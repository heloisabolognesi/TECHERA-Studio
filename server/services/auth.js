import { getDb, publicUser, createSessionToken } from './adminStorage.js';

const COOKIE_NAME = 'techera_session';
const SESSION_DAYS = 7;

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map((part) => part.trim().split('=')) .filter(([key, value]) => key && value).map(([key, ...value]) => [key, decodeURIComponent(value.join('='))]));
}

export async function getAuthenticatedUser(req) {
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  if (!token) return null;
  const db = await getDb();
  const session = db.sessions.find((item) => item.token === token && new Date(item.expiresAt) > new Date());
  if (!session) return null;
  const user = db.users.find((item) => item.id === session.userId && item.active);
  return user || null;
}

export function requireAuth(user) {
  if (!user) {
    const error = new Error('É necessário entrar na plataforma para continuar.');
    error.statusCode = 401; error.code = 'AUTHENTICATION_REQUIRED'; throw error;
  }
  return user;
}

export function requireRole(user, ...roles) {
  requireAuth(user);
  if (!roles.includes(user.role)) {
    const error = new Error('Você não tem permissão para acessar este recurso.');
    error.statusCode = 403; error.code = 'FORBIDDEN'; throw error;
  }
  return user;
}

export function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax${secure}; Path=/; Max-Age=${SESSION_DAYS * 86400}`);
}

export function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; SameSite=Lax${secure}; Path=/; Max-Age=0`);
}

export function sessionRecord(userId) {
  const token = createSessionToken();
  return { token, session: { token, userId, expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000).toISOString() } };
}

export { publicUser };
