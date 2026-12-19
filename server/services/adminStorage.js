import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { DATA_DIR } from '../config.js';
import { isDatabaseConfigured, query, withTransaction } from './postgres.js';

export const ADMIN_DB_PATH = `${DATA_DIR}/admin.json`;
let mutationQueue = Promise.resolve();
const EMPTY_DB = { users: [], sessions: [], repositories: [], publications: [], integrationErrors: [] };

function withLock(task) { const run = mutationQueue.then(task, task); mutationQueue = run.catch(() => {}); return run; }
async function readLocalDb() { await fs.mkdir(DATA_DIR, { recursive: true }); try { return { ...EMPTY_DB, ...JSON.parse(await fs.readFile(ADMIN_DB_PATH, 'utf8')) }; } catch (error) { if (error.code !== 'ENOENT') throw error; return structuredClone(EMPTY_DB); } }
async function writeLocalDb(db) { const temp = `${ADMIN_DB_PATH}.${crypto.randomUUID()}.tmp`; await fs.writeFile(temp, JSON.stringify(db, null, 2), 'utf8'); await fs.rename(temp, ADMIN_DB_PATH); }

function fromRows(rows) {
  return {
    users: rows.users.map((r) => ({ id: r.id, name: r.name, email: r.email, role: r.role, active: r.active, passwordSalt: r.password_salt, passwordHash: r.password_hash, createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString() })),
    sessions: rows.sessions.map((r) => ({ token: r.token, userId: r.user_id, expiresAt: r.expires_at.toISOString() })),
    repositories: rows.repositories.map((r) => ({ id: r.id, owner: r.owner, name: r.name, url: r.url, branches: r.branches, active: r.active, createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString() })),
    publications: rows.publications.map((r) => ({ id: r.id, userId: r.user_id, projectId: r.project_id, repositoryId: r.repository_id, studentName: r.student_name, projectName: r.project_name, fileName: r.file_name, repositoryName: r.repository_name, repositoryUrl: r.repository_url, branch: r.branch, commitMessage: r.commit_message, createdAt: r.created_at.toISOString(), status: r.status, githubCommitSha: r.github_commit_sha, githubCommitUrl: r.github_commit_url, githubFileUrl: r.github_file_url, errorDetails: r.error_details })),
    integrationErrors: rows.integrationErrors.map((r) => ({ id: r.id, type: r.type, message: r.message, createdAt: r.created_at.toISOString() })),
  };
}

async function readPostgresDb() {
  const [users, sessions, repositories, publications, integrationErrors] = await Promise.all([
    query('SELECT * FROM users'), query('SELECT * FROM sessions'), query('SELECT * FROM repositories'), query('SELECT * FROM publications ORDER BY created_at DESC'), query('SELECT * FROM integration_errors ORDER BY created_at DESC'),
  ]);
  return fromRows({ users: users.rows, sessions: sessions.rows, repositories: repositories.rows, publications: publications.rows, integrationErrors: integrationErrors.rows });
}

async function persistPostgresDb(db) {
  return withTransaction(async (client) => {
    await client.query('DELETE FROM publications'); await client.query('DELETE FROM sessions'); await client.query('DELETE FROM integration_errors'); await client.query('DELETE FROM repositories'); await client.query('DELETE FROM users');
    for (const item of db.users) await client.query('INSERT INTO users(id,name,email,role,active,password_salt,password_hash,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)', [item.id, item.name, item.email, item.role, item.active !== false, item.passwordSalt, item.passwordHash, item.createdAt, item.updatedAt]);
    for (const item of db.sessions) await client.query('INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,$3)', [item.token, item.userId, item.expiresAt]);
    for (const item of db.repositories) await client.query('INSERT INTO repositories(id,owner,name,url,branches,active,created_at,updated_at) VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8)', [item.id, item.owner, item.name, item.url, JSON.stringify(item.branches || ['main']), item.active !== false, item.createdAt, item.updatedAt]);
    for (const item of db.publications) await client.query('INSERT INTO publications(id,user_id,project_id,repository_id,student_name,project_name,file_name,repository_name,repository_url,branch,commit_message,created_at,status,github_commit_sha,github_commit_url,github_file_url,error_details) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)', [item.id, item.userId, item.projectId || null, item.repositoryId, item.studentName, item.projectName || null, item.fileName, item.repositoryName, item.repositoryUrl, item.branch, item.commitMessage, item.createdAt, item.status, item.githubCommitSha || null, item.githubCommitUrl || null, item.githubFileUrl || null, item.errorDetails || null]);
    for (const item of db.integrationErrors) await client.query('INSERT INTO integration_errors(id,type,message,created_at) VALUES($1,$2,$3,$4)', [item.id, item.type, item.message, item.createdAt]);
  });
}

export async function updateDb(mutator) { return withLock(async () => { const db = isDatabaseConfigured() ? await readPostgresDb() : await readLocalDb(); const result = await mutator(db); if (isDatabaseConfigured()) await persistPostgresDb(db); else await writeLocalDb(db); return result; }); }
export async function getDb() { return isDatabaseConfigured() ? readPostgresDb() : readLocalDb(); }
export function publicUser(user) { if (!user) return null; return { id: user.id, name: user.name, email: user.email, role: user.role, active: user.active, createdAt: user.createdAt, updatedAt: user.updatedAt }; }
export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) { return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') }; }
export function verifyPassword(password, user) { if (!user?.passwordHash || !user?.passwordSalt) return false; const candidate = crypto.scryptSync(password, user.passwordSalt, 64).toString('hex'); return crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(user.passwordHash, 'hex')); }
export function createSessionToken() { return crypto.randomBytes(32).toString('hex'); }
export function sanitizeRepository(repository) { return { id: repository.id, owner: repository.owner, name: repository.name, url: repository.url, branches: repository.branches || ['main'], active: repository.active !== false, createdAt: repository.createdAt, updatedAt: repository.updatedAt }; }
export function sanitizePublication(publication) { return { ...publication }; }

export async function bootstrapAdmin() {
  if (process.env.NODE_ENV === 'production' && !isDatabaseConfigured()) { const error = new Error('DATABASE_URL é obrigatório em produção; o fallback JSON foi desativado.'); error.code = 'DATABASE_NOT_CONFIGURED'; error.statusCode = 503; throw error; }
  const email = process.env.ADMIN_EMAIL; const password = process.env.ADMIN_PASSWORD; if (!email || !password) return;
  await updateDb(async (db) => { if (db.users.some((user) => user.email === email.toLowerCase())) return; const credentials = hashPassword(password); const now = new Date().toISOString(); db.users.push({ id: crypto.randomUUID(), name: process.env.ADMIN_NAME || 'Administrador', email: email.toLowerCase(), role: 'administrator', active: true, passwordSalt: credentials.salt, passwordHash: credentials.hash, createdAt: now, updatedAt: now }); });
}
