import crypto from 'node:crypto';
import { getDb, updateDb, hashPassword, publicUser, sanitizeRepository, sanitizePublication } from '../services/adminStorage.js';
import { clearSessionCookie, getAuthenticatedUser, requireAuth, requireRole, sessionRecord, setSessionCookie } from '../services/auth.js';
import { verifyPassword } from '../services/adminStorage.js';
import { getGithubFile, getGithubRepository, listGithubRepositories, publishFile } from '../services/githubPublisher.js';
import { getStoredProjectById } from '../services/projectStorage.js';
import { generateMicroPythonFromIR } from '../services/micropythonGenerator.js';

function sendJson(res, status, payload) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(payload)); }
async function readJson(req) { let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 2 * 1024 * 1024) { const e = new Error('A requisição excede o limite permitido.'); e.statusCode = 413; e.code = 'BODY_TOO_LARGE'; throw e; } } try { return raw ? JSON.parse(raw) : {}; } catch { const e = new Error('Os dados enviados não são um JSON válido.'); e.statusCode = 400; e.code = 'INVALID_JSON'; throw e; } }
function fail(message, statusCode = 400, code = 'VALIDATION_ERROR') { const e = new Error(message); e.statusCode = statusCode; e.code = code; return e; }
function safeText(value, field, max = 180) { if (typeof value !== 'string' || !value.trim() || value.length > max) throw fail(`O campo ${field} é obrigatório e possui tamanho inválido.`); return value.trim(); }
function queryFilters(url) { return { studentId: url.searchParams.get('studentId'), repositoryId: url.searchParams.get('repositoryId'), status: url.searchParams.get('status'), fileName: url.searchParams.get('fileName'), from: url.searchParams.get('from'), to: url.searchParams.get('to'), page: Math.max(1, Number(url.searchParams.get('page') || 1)), pageSize: Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') || 20))) }; }

export async function routeAdminRequest(req, res) {
  const url = new URL(req.url || '/', 'http://localhost');
  const path = url.pathname;
  if (req.method === 'POST' && path === '/api/auth/login') {
    const { email, password } = await readJson(req); const db = await getDb();
    const user = db.users.find((item) => item.email === String(email || '').trim().toLowerCase() && item.active);
    const valid = user && typeof password === 'string' && verifyPassword(password, user);
    if (!valid) throw fail('E-mail ou senha inválidos.', 401, 'INVALID_CREDENTIALS');
    const { token, session } = sessionRecord(user.id); await updateDb((data) => { data.sessions = data.sessions.filter((item) => new Date(item.expiresAt) > new Date()); data.sessions.push(session); }); setSessionCookie(res, token); sendJson(res, 200, { user: publicUser(user) }); return true;
  }
  if (req.method === 'POST' && path === '/api/auth/logout') { const user = await getAuthenticatedUser(req); const token = req.headers.cookie?.match(/techera_session=([^;]+)/)?.[1]; if (token) await updateDb((db) => { db.sessions = db.sessions.filter((item) => item.token !== decodeURIComponent(token)); }); clearSessionCookie(res); sendJson(res, 200, { loggedOut: true }); return true; }
  if (req.method === 'GET' && path === '/api/auth/me') { sendJson(res, 200, { user: publicUser(await getAuthenticatedUser(req)) }); return true; }

  const user = await getAuthenticatedUser(req);
  if (req.method === 'GET' && path === '/api/repositories') {
    requireAuth(user);
    const db = await getDb();
    sendJson(res, 200, { repositories: db.repositories.filter((repository) => repository.active).map((repository) => ({ id: repository.id, owner: repository.owner, name: repository.name, url: repository.url, branches: repository.branches })) });
    return true;
  }
  const repositoryFileMatch = path.match(/^\/api\/repositories\/([^/]+)\/file$/);
  if (req.method === 'GET' && repositoryFileMatch) {
    requireAuth(user);
    const db = await getDb();
    const repository = db.repositories.find((item) => item.id === repositoryFileMatch[1] && item.active);
    if (!repository) throw fail('Repositório não autorizado ou inexistente.', 403, 'REPOSITORY_NOT_AUTHORIZED');
    const branch = safeText(url.searchParams.get('branch') || repository.branches[0], 'branch', 100);
    const fileName = safeText(url.searchParams.get('path'), 'caminho do arquivo', 240);
    if (fileName.startsWith('/') || fileName.split('/').includes('..')) throw fail('O caminho do arquivo não é seguro.');
    if (!repository.branches.includes(branch)) throw fail('A branch selecionada não é permitida para este repositório.');
    sendJson(res, 200, { file: await getGithubFile({ owner: repository.owner, repository: repository.name, branch, path: fileName }) });
    return true;
  }
  if (path.startsWith('/api/admin')) requireRole(user, 'administrator');
  else if (path === '/api/publish' || path === '/api/history') requireAuth(user);
  else return false;

  if (req.method === 'GET' && path === '/api/admin/overview') {
    const db = await getDb(); const success = db.publications.filter((p) => p.status === 'success').length;
    sendJson(res, 200, { overview: { totalPublications: db.publications.length, successfulPublications: success, failedPublications: db.publications.filter((p) => p.status === 'failed').length, registeredStudents: db.users.filter((u) => u.role === 'student').length, authorizedRepositories: db.repositories.filter((r) => r.active).length, recentActivity: db.publications.slice(0, 8).map(sanitizePublication) } }); return true;
  }
  if (req.method === 'GET' && path === '/api/history') {
    const db = await getDb(); const f = queryFilters(url); let items = db.publications.filter((p) => (user.role === 'administrator' || p.userId === user.id) && (!f.studentId || p.userId === f.studentId) && (!f.repositoryId || p.repositoryId === f.repositoryId) && (!f.status || p.status === f.status) && (!f.fileName || p.fileName.toLowerCase().includes(f.fileName.toLowerCase())) && (!f.from || p.createdAt >= f.from) && (!f.to || p.createdAt <= `${f.to}T23:59:59.999Z`)); const total = items.length; items = items.slice((f.page - 1) * f.pageSize, f.page * f.pageSize); sendJson(res, 200, { records: items.map(sanitizePublication), pagination: { page: f.page, pageSize: f.pageSize, total, pages: Math.ceil(total / f.pageSize) } }); return true;
  }
  if (req.method === 'GET' && path === '/api/admin/students') { const db = await getDb(); sendJson(res, 200, { students: db.users.filter((u) => u.role === 'student').map(publicUser) }); return true; }
  if (req.method === 'POST' && path === '/api/admin/students') { const data = await readJson(req); const name = safeText(data.name, 'nome'); const email = safeText(data.email, 'e-mail', 200).toLowerCase(); const password = safeText(data.password, 'senha', 200); if (!email.includes('@') || password.length < 8) throw fail('Informe um e-mail válido e uma senha com pelo menos 8 caracteres.'); const credentials = hashPassword(password); const now = new Date().toISOString(); const student = await updateDb((db) => { if (db.users.some((u) => u.email === email)) throw fail('Já existe uma conta com este e-mail.', 409, 'DUPLICATE_EMAIL'); const item = { id: crypto.randomUUID(), name, email, role: 'student', active: true, passwordSalt: credentials.salt, passwordHash: credentials.hash, createdAt: now, updatedAt: now }; db.users.push(item); return item; }); sendJson(res, 201, { student: publicUser(student) }); return true; }
  const studentMatch = path.match(/^\/api\/admin\/students\/([^/]+)$/);
  if (studentMatch && req.method === 'PATCH') { const data = await readJson(req); const student = await updateDb((db) => { const item = db.users.find((u) => u.id === studentMatch[1] && u.role === 'student'); if (!item) throw fail('Aluno não encontrado.', 404, 'STUDENT_NOT_FOUND'); if (data.name !== undefined) item.name = safeText(data.name, 'nome'); if (data.active !== undefined) item.active = Boolean(data.active); if (data.password) { const credentials = hashPassword(safeText(data.password, 'senha', 200)); item.passwordSalt = credentials.salt; item.passwordHash = credentials.hash; } item.updatedAt = new Date().toISOString(); return item; }); sendJson(res, 200, { student: publicUser(student) }); return true; }
  if (req.method === 'GET' && path === '/api/admin/repositories') { const db = await getDb(); sendJson(res, 200, { repositories: db.repositories.map(sanitizeRepository) }); return true; }
  if (req.method === 'POST' && path === '/api/admin/repositories/sync') {
    const data = await readJson(req); const owner = safeText(data.owner, 'proprietário', 100); const githubRepositories = await listGithubRepositories(owner);
    const repositories = await updateDb((db) => githubRepositories.map((githubRepository) => {
      const existing = db.repositories.find((repository) => repository.owner.toLowerCase() === githubRepository.owner.toLowerCase() && repository.name === githubRepository.name);
      const now = new Date().toISOString();
      const item = existing || { id: crypto.randomUUID(), createdAt: now };
      Object.assign(item, { owner: githubRepository.owner, name: githubRepository.name, url: githubRepository.url, branches: githubRepository.branches.length ? githubRepository.branches : ['main'], active: true, updatedAt: now });
      if (!existing) db.repositories.push(item);
      return item;
    }));
    sendJson(res, 200, { owner, synchronized: repositories.length, repositories: repositories.map(sanitizeRepository) }); return true;
  }
  if (req.method === 'POST' && path === '/api/admin/repositories') { const data = await readJson(req); const owner = safeText(data.owner, 'proprietário', 100); const name = safeText(data.name, 'repositório', 100); const branches = Array.isArray(data.branches) && data.branches.length ? data.branches.map((b) => safeText(b, 'branch', 100)) : ['main']; const github = await getGithubRepository(owner, name); const now = new Date().toISOString(); const repository = await updateDb((db) => { if (db.repositories.some((r) => r.owner === owner && r.name === name)) throw fail('Este repositório já está autorizado.', 409, 'DUPLICATE_REPOSITORY'); const item = { id: crypto.randomUUID(), owner, name, url: github.html_url || `https://github.com/${owner}/${name}`, branches, active: true, createdAt: now, updatedAt: now }; db.repositories.push(item); return item; }); sendJson(res, 201, { repository: sanitizeRepository(repository) }); return true; }
  const repoMatch = path.match(/^\/api\/admin\/repositories\/([^/]+)$/);
  if (repoMatch && req.method === 'PATCH') { const data = await readJson(req); const repository = await updateDb((db) => { const item = db.repositories.find((r) => r.id === repoMatch[1]); if (!item) throw fail('Repositório não encontrado.', 404, 'REPOSITORY_NOT_FOUND'); if (data.branches) item.branches = data.branches.map((b) => safeText(b, 'branch', 100)); if (data.active !== undefined) item.active = Boolean(data.active); item.updatedAt = new Date().toISOString(); return item; }); sendJson(res, 200, { repository: sanitizeRepository(repository) }); return true; }
  if (req.method === 'GET' && path === '/api/admin/integration') { const db = await getDb(); sendJson(res, 200, { configured: Boolean(process.env.GITHUB_TOKEN), repositories: db.repositories.map(sanitizeRepository), lastSuccess: db.publications.find((p) => p.status === 'success') || null, recentErrors: db.integrationErrors.slice(0, 10) }); return true; }
  if (req.method === 'GET' && path === '/api/admin/errors') { const db = await getDb(); sendJson(res, 200, { errors: db.integrationErrors.slice(0, 100) }); return true; }
  if (req.method === 'POST' && path === '/api/publish') {
    const data = await readJson(req); const repositoryId = safeText(data.repositoryId, 'repositório'); const fileName = safeText(data.fileName, 'nome do arquivo', 240); if (fileName.startsWith('/') || fileName.split('/').includes('..')) throw fail('O caminho do arquivo não é seguro.'); const content = safeText(data.content, 'conteúdo', 500000); const commitMessage = safeText(data.commitMessage, 'mensagem do commit', 200); const db = await getDb(); const repository = db.repositories.find((r) => r.id === repositoryId && r.active); if (!repository) throw fail('Repositório não autorizado ou inexistente.', 403, 'REPOSITORY_NOT_AUTHORIZED'); const branch = data.branch || repository.branches[0]; if (!repository.branches.includes(branch)) throw fail('A branch selecionada não é permitida para este repositório.');
    let projectName = data.projectName || null; let projectId = data.projectId || null;
    if (projectId) { const project = await getStoredProjectById(projectId); if (!project) throw fail('Projeto de origem não encontrado.', 404, 'PROJECT_NOT_FOUND'); const generation = generateMicroPythonFromIR(project.interpretation); if (generation.status === 'blocked') throw fail('A publicação foi bloqueada porque o IR do projeto é inválido ou não possui uma geração MicroPython segura.', 422, 'GENERATION_BLOCKED'); projectName = projectName || project.metadata?.projectName || project.originalFileName; }
    const existingFile = await getGithubFile({ owner: repository.owner, repository: repository.name, branch, path: fileName });
    if (existingFile.exists && data.overwriteConfirmed !== true) throw fail(`O arquivo ${fileName} já existe na branch ${branch}. Confirme explicitamente a substituição antes de publicar.`, 409, 'OVERWRITE_CONFIRMATION_REQUIRED');
    const base = { id: crypto.randomUUID(), userId: user.id, studentName: user.name, projectId, projectName, fileName, repositoryId, repositoryName: repository.name, repositoryUrl: repository.url, branch, commitMessage, createdAt: new Date().toISOString(), status: 'failed', githubCommitSha: null, githubCommitUrl: null, githubFileUrl: null, errorDetails: null };
    try { const result = await publishFile({ owner: repository.owner, repository: repository.name, branch, path: fileName, content, commitMessage }); base.status = 'success'; base.githubCommitSha = result.sha; base.githubCommitUrl = result.commitUrl; base.githubFileUrl = result.fileUrl; await updateDb((dataDb) => { dataDb.publications.unshift(base); }); sendJson(res, 201, { publication: sanitizePublication(base) }); } catch (error) { base.errorDetails = error.message; await updateDb((dataDb) => { dataDb.publications.unshift(base); dataDb.integrationErrors.unshift({ id: crypto.randomUUID(), type: error.code || 'GITHUB_ERROR', message: error.message, createdAt: base.createdAt }); }); throw error; } return true;
  }
  return false;
}
