/**
 * Client-side validation and API service for importing LEGO Education SPIKE App 3 (.llsp3) files.
 */

export const SUPPORTED_SPIKE_EXTENSION = '.llsp3';
export const MAX_SPIKE_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function isSupportedSpikeFile(fileName = '') {
  return fileName.toLowerCase().endsWith(SUPPORTED_SPIKE_EXTENSION);
}

/**
 * Validates extension and file size on the client before uploading to the server.
 * Authoritative content/signature validation always happens on the backend.
 */
export function validateSpikeFileSelection(file) {
  if (!file) {
    return {
      valid: false,
      error: 'Nenhum arquivo selecionado.',
    };
  }

  if (!isSupportedSpikeFile(file.name)) {
    return {
      valid: false,
      error: `Formato não suportado (${file.name}). Selecione um arquivo com extensão ${SUPPORTED_SPIKE_EXTENSION} exportado do LEGO Education SPIKE App 3.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: 'O arquivo selecionado está vazio e não pode ser importado.',
    };
  }

  if (file.size > MAX_SPIKE_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'O arquivo ultrapassa o limite máximo permitido de 10 MB.',
    };
  }

  return { valid: true, error: null };
}

export async function importSpikeProject(file) {
  const formData = new FormData();
  formData.append('file', file);

  let response;
  try {
    response = await fetch('/api/projects/import', {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      'Não foi possível conectar ao servidor de análise. Verifique se o backend do Tech Era Studio está em execução.'
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(
      payload?.error ||
        'Não foi possível importar o arquivo selecionado. Verifique se ele é um projeto .llsp3 válido.'
    );
  }

  return payload;
}
