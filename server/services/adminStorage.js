import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { DATA_DIR } from '../config.js';

export const ADMIN_DB_PATH = `${DATA_DIR}/admin.json`;
let mutationQueue = Promise.resolve();

const EMPTY_DB = {
  users: [],
  sessions: [],
  repositories: [],
  publications: [],
  integrationErrors: [],
};

function withLock(task) {
  const run = mutationQueue.then(task, task);
  mutationQueue = run.catch(() => {});
  return run;
}

async function readDb() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const data = JSON.parse(await fs.readFile(ADMIN_DB_PATH, 'utf8'));
    return { ...EMPTY_DB, ...data };
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return structuredClone(EMPTY_DB);
  }
}

async function writeDb(db) {
  const temp = `${ADMIN_DB_PATH}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(temp, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(temp, ADMIN_DB_PATH);
}

export async function updateDb(mutator) {
  return withLock(async () => {
    const db = await readDb();
    const result = await mutator(db);
    await writeDb(db);
    return result;
  });
}

export async function getDb() {
  return readDb();
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return {
    salt,
    hash: crypto.scryptSync(password, salt, 64).toString('hex'),
  };
}

export function verifyPassword(password, user) {
  if (!user?.passwordHash || !user?.passwordSalt) return false;
  const candidate = crypto.scryptSync(password, user.passwordSalt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(user.passwordHash, 'hex'));
}

export function createSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function sanitizeRepository(repository) {
  return {
    id: repository.id,
    owner: repository.owner,
    name: repository.name,
    url: repository.url,
    branches: repository.branches || ['main'],
    active: repository.active !== false,
    createdAt: repository.createdAt,
    updatedAt: repository.updatedAt,
  };
}

export function sanitizePublication(publication) {
  return { ...publication };
}

export async function bootstrapAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  await updateDb(async (db) => {
    if (db.users.some((user) => user.email === email.toLowerCase())) return;
    const credentials = hashPassword(password);
    const now = new Date().toISOString();
    db.users.push({
      id: crypto.randomUUID(), name: process.env.ADMIN_NAME || 'Administrador',
      email: email.toLowerCase(), role: 'administrator', active: true,
      passwordSalt: credentials.salt, passwordHash: credentials.hash,
      createdAt: now, updatedAt: now,
    });
  });
}
