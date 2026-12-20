async function request(url, options = {}) {
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'Não foi possível concluir a solicitação.');
  return payload;
}
export const getCurrentUser = () => request('/api/auth/me');
export const login = (email, password) => request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
export const logout = () => request('/api/auth/logout', { method: 'POST' });
export const fetchHistory = (params = '') => request(`/api/history${params}`);
export const publishFile = (data) => request('/api/publish', { method: 'POST', body: JSON.stringify(data) });
export const checkRepositoryFile = (repositoryId, branch, fileName) => request(`/api/repositories/${encodeURIComponent(repositoryId)}/file?branch=${encodeURIComponent(branch)}&path=${encodeURIComponent(fileName)}`);
export const fetchOverview = () => request('/api/admin/overview');
export const fetchStudents = () => request('/api/admin/students');
export const createStudent = (data) => request('/api/admin/students', { method: 'POST', body: JSON.stringify(data) });
export const updateStudent = (id, data) => request(`/api/admin/students/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) });
export const fetchRepositories = () => request('/api/admin/repositories');
export const createRepository = (data) => request('/api/admin/repositories', { method: 'POST', body: JSON.stringify(data) });
export const syncRepositories = (owner) => request('/api/admin/repositories/sync', { method: 'POST', body: JSON.stringify({ owner }) });
export const updateRepository = (id, data) => request(`/api/admin/repositories/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) });
export const fetchIntegration = () => request('/api/admin/integration');
export const fetchPublishRepositories = () => request('/api/repositories');
