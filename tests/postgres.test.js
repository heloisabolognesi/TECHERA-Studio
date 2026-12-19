import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDatabaseConfigured, normalizeQueryValues, requireDatabase } from '../server/services/postgres.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('configuração PostgreSQL exige DATABASE_URL sem expor credenciais', () => {
  const previous = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    assert.equal(isDatabaseConfigured(), false);
    assert.throws(() => requireDatabase(), (error) => error.code === 'DATABASE_NOT_CONFIGURED' && error.statusCode === 503);
  } finally {
    if (previous === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = previous;
  }
});

test('schema PostgreSQL contém integridade relacional e não inclui credenciais', async () => {
  const schema = await fs.readFile(path.join(root, 'server/db/schema.sql'), 'utf8');
  assert.match(schema, /CREATE TABLE IF NOT EXISTS users/);
  assert.match(schema, /REFERENCES users\(id\)/);
  assert.match(schema, /REFERENCES projects\(id\)/);
  assert.match(schema, /REFERENCES repositories\(id\)/);
  assert.doesNotMatch(schema, /postgresql:\/\/[^\s]+:[^\s]+@/);
});

test('consultas sem parâmetros passam array vazio compatível com pg-pool', () => {
  assert.deepEqual(normalizeQueryValues(undefined), []);
  assert.deepEqual(normalizeQueryValues([]), []);
  assert.deepEqual(normalizeQueryValues(['valor']), ['valor']);
});
