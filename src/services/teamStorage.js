/**
 * Team-wide project storage API client for Equipe Tech Era.
 */

export const TEAM_STORAGE_SCOPE = 'equipe-tech-era';

export async function fetchTeamProjects() {
  let response;
  try {
    response = await fetch('/api/projects');
  } catch {
    throw new Error(
      'Não foi possível conectar ao servidor local para carregar os projetos da equipe.'
    );
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      payload?.error || 'Erro ao carregar a biblioteca de projetos da equipe.'
    );
  }

  return Array.isArray(payload?.projects) ? payload.projects : [];
}

export async function fetchTeamProjectById(projectId) {
  let response;
  try {
    response = await fetch(`/api/projects/${encodeURIComponent(projectId)}`);
  } catch {
    throw new Error(
      'Não foi possível conectar ao servidor local para carregar os detalhes do projeto.'
    );
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      payload?.error || 'Projeto não encontrado na biblioteca da equipe.'
    );
  }

  if (!payload?.project) {
    throw new Error('Resposta inválida do servidor ao carregar o projeto.');
  }

  return payload.project;
}

export async function fetchTeamProjectMicroPython(projectId) {
  let response;
  try {
    response = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/micropython`
    );
  } catch {
    throw new Error(
      'Não foi possível conectar ao servidor local para gerar o código MicroPython.'
    );
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      payload?.error || 'Não foi possível gerar o código MicroPython deste projeto.'
    );
  }

  if (!payload?.generation) {
    throw new Error('Resposta inválida do servidor ao gerar o código.');
  }

  return payload.generation;
}

export async function removeTeamProject(projectId) {
  let response;
  try {
    response = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    });
  } catch {
    throw new Error(
      'Não foi possível conectar ao servidor local para remover o projeto.'
    );
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.error || 'Não foi possível remover o projeto.');
  }

  return payload;
}
