import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
let pool;

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export function requireDatabase() {
  if (!isDatabaseConfigured()) {
    const error = new Error('O banco de dados PostgreSQL não está configurado no servidor. Defina DATABASE_URL.');
    error.code = 'DATABASE_NOT_CONFIGURED';
    error.statusCode = 503;
    throw error;
  }
}

function getPool() {
  requireDatabase();
  if (!pool) {
    const sslRequired = process.env.DATABASE_SSL === 'require' || /supabase\.co/i.test(process.env.DATABASE_URL);
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DATABASE_POOL_MAX) || 10, ssl: sslRequired ? { rejectUnauthorized: false } : undefined });
    pool.on('error', (error) => console.error('[Tech Era Studio DB] Erro inesperado no pool PostgreSQL:', error.code || error.name || 'DATABASE_ERROR'));
  }
  return pool;
}

export function normalizeQueryValues(values) {
  return values === undefined ? [] : values;
}

export function query(text, values = undefined) {
  return getPool().query(text, normalizeQueryValues(values));
}

export async function withTransaction(task) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await task(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function closeDatabase() {
  if (pool) { await pool.end(); pool = undefined; }
}

export async function applySchema() {
  const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'db', 'schema.sql');
  const schema = await fs.readFile(schemaPath, 'utf8');
  await withTransaction(async (client) => {
    await client.query(schema);
    await client.query("INSERT INTO schema_migrations(version) VALUES ('001-initial') ON CONFLICT (version) DO NOTHING");
  });
}
