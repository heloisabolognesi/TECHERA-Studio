export const GITHUB_PROVIDER = 'GitHub';

function githubHeaders() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    const error = new Error('A integração do GitHub não está configurada no servidor.');
    error.code = 'GITHUB_NOT_CONFIGURED';
    error.statusCode = 503;
    throw error;
  }
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
}

function apiBase() {
  return (process.env.GITHUB_API_URL || 'https://api.github.com').replace(/\/$/, '');
}

function contentEndpoint(owner, repository, path) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  return `${apiBase()}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}/contents/${encodedPath}`;
}

export async function getGithubRepository(owner, name) {
  const response = await fetch(`${apiBase()}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`, { headers: githubHeaders() });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.message || 'Não foi possível verificar o repositório no GitHub.');
    error.statusCode = response.status === 404 ? 404 : 502;
    error.code = 'GITHUB_API_ERROR';
    error.details = { status: response.status, message: body.message };
    throw error;
  }
  return body;
}

export async function getGithubFile({ owner, repository, branch, path }) {
  const response = await fetch(`${contentEndpoint(owner, repository, path)}?ref=${encodeURIComponent(branch)}`, { headers: githubHeaders() });
  const body = await response.json().catch(() => ({}));
  if (response.status === 404) return { exists: false, path, branch };
  if (!response.ok) {
    const error = new Error(body.message || 'Não foi possível verificar o arquivo no GitHub.');
    error.statusCode = 502;
    error.code = 'GITHUB_API_ERROR';
    error.details = { status: response.status, message: body.message };
    throw error;
  }
  return { exists: true, path, branch, sha: body.sha || null, url: body.html_url || null };
}

export async function publishFile({ owner, repository, branch, path, content, commitMessage }) {
  const response = await fetch(contentEndpoint(owner, repository, path), {
    method: 'PUT',
    headers: githubHeaders(),
    body: JSON.stringify({ message: commitMessage, content: Buffer.from(content, 'utf8').toString('base64'), branch }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.message || 'O GitHub recusou a publicação.');
    error.statusCode = 502;
    error.code = 'GITHUB_API_ERROR';
    error.details = { status: response.status, message: body.message, documentationUrl: body.documentation_url };
    throw error;
  }
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  return {
    sha: body.commit?.sha || null,
    commitUrl: body.commit?.html_url || null,
    fileUrl: body.content?.html_url || `https://github.com/${owner}/${repository}/blob/${encodeURIComponent(branch)}/${encodedPath}`,
    repositoryUrl: `https://github.com/${owner}/${repository}`,
  };
}
