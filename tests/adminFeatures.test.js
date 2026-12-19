import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../server/services/adminStorage.js';
import { sessionRecord } from '../server/services/auth.js';
import { getGithubFile, publishFile } from '../server/services/githubPublisher.js';

test('credenciais são armazenadas como hash e verificadas sem expor a senha', () => {
  const credentials = hashPassword('senha-segura-123');
  const user = { passwordSalt: credentials.salt, passwordHash: credentials.hash };
  assert.notEqual(credentials.hash, 'senha-segura-123');
  assert.equal(verifyPassword('senha-segura-123', user), true);
  assert.equal(verifyPassword('senha-incorreta', user), false);
});

test('sessão usa token aleatório e expiração futura', () => {
  const { token, session } = sessionRecord('student-1');
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal(session.userId, 'student-1');
  assert.ok(new Date(session.expiresAt) > new Date());
});

test('publicador envia conteúdo à API GitHub e captura commit confirmado', async () => {
  const previousFetch = globalThis.fetch;
  const previousToken = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = 'token-apenas-no-teste';
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({
      commit: { sha: 'abc123', html_url: 'https://github.com/org/repo/commit/abc123' },
      content: { html_url: 'https://github.com/org/repo/blob/main/programa.py' },
    }), { status: 201, headers: { 'content-type': 'application/json' } });
  };
  try {
    const result = await publishFile({ owner: 'org', repository: 'repo', branch: 'main', path: 'programa.py', content: 'print("oi")', commitMessage: 'Publicação de teste' });
    assert.equal(result.sha, 'abc123');
    assert.match(request.url, /\/repos\/org\/repo\/contents\/programa.py$/);
    const body = JSON.parse(request.options.body);
    assert.equal(body.branch, 'main');
    assert.equal(Buffer.from(body.content, 'base64').toString(), 'print("oi")');
    assert.match(request.options.headers.Authorization, /^Bearer /);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.GITHUB_TOKEN; else process.env.GITHUB_TOKEN = previousToken;
  }
});

test('publicador transforma resposta recusada pelo GitHub em erro sem sucesso falso', async () => {
  const previousFetch = globalThis.fetch;
  const previousToken = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = 'token-apenas-no-teste';
  globalThis.fetch = async () => new Response(JSON.stringify({ message: 'Branch protegida' }), { status: 422 });
  try {
    await assert.rejects(() => publishFile({ owner: 'org', repository: 'repo', branch: 'main', path: 'programa.py', content: 'x', commitMessage: 'Teste' }), (error) => error.code === 'GITHUB_API_ERROR' && error.message === 'Branch protegida');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.GITHUB_TOKEN; else process.env.GITHUB_TOKEN = previousToken;
  }
});

test('consulta de arquivo distingue arquivo existente de caminho inexistente', async () => {
  const previousFetch = globalThis.fetch;
  const previousToken = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = 'token-apenas-no-teste';
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ sha: 'file-sha', html_url: 'https://github.com/org/repo/blob/main/programa.py' }), { status: 200 });
    const existing = await getGithubFile({ owner: 'org', repository: 'repo', branch: 'main', path: 'programa.py' });
    assert.equal(existing.exists, true);
    assert.equal(existing.sha, 'file-sha');

    globalThis.fetch = async () => new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    const missing = await getGithubFile({ owner: 'org', repository: 'repo', branch: 'main', path: 'novo.py' });
    assert.equal(missing.exists, false);
    assert.equal(missing.path, 'novo.py');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.GITHUB_TOKEN; else process.env.GITHUB_TOKEN = previousToken;
  }
});
