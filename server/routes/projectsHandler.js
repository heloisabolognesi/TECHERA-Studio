import { SECURITY_LIMITS } from '../config.js';
import {
  ValidationError,
  validateUploadedFile,
} from '../services/fileValidator.js';
import { analyzeSpikeProject } from '../services/projectAnalyzer.js';
import {
  deleteStoredProject,
  getStoredProjectById,
  listStoredProjects,
  saveImportedProject,
} from '../services/projectStorage.js';
import { generateMicroPythonFromIR } from '../services/micropythonGenerator.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

/**
 * Buffers the incoming HTTP request while strictly enforcing a byte ceiling
 * before multipart parsing runs.
 */
async function readRequestBodyWithLimit(req, maxBytes) {
  const contentLengthHeader = req.headers['content-length'];
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (!Number.isNaN(declaredLength) && declaredLength > maxBytes) {
      throw new ValidationError(
        `O arquivo ultrapassa o limite máximo permitido de ${Math.round(SECURITY_LIMITS.maxFileSizeBytes / (1024 * 1024))} MB.`,
        413,
        'FILE_TOO_LARGE'
      );
    }
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        settled = true;
        req.destroy();
        reject(
          new ValidationError(
            `O arquivo ultrapassa o limite máximo permitido de ${Math.round(SECURITY_LIMITS.maxFileSizeBytes / (1024 * 1024))} MB.`,
            413,
            'FILE_TOO_LARGE'
          )
        );
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks));
    });

    req.on('error', () => {
      if (settled) return;
      settled = true;
      reject(
        new ValidationError(
          'Falha na transmissão do arquivo enviado.',
          400,
          'UPLOAD_STREAM_ERROR'
        )
      );
    });
  });
}

async function handleImportProject(req, res) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    throw new ValidationError(
      'Requisição de envio inválida. Utilize envio de arquivo multipart/form-data.',
      400,
      'INVALID_CONTENT_TYPE'
    );
  }

  const maxRequestBytes =
    SECURITY_LIMITS.maxFileSizeBytes + SECURITY_LIMITS.maxMultipartOverheadBytes;
  const rawBody = await readRequestBodyWithLimit(req, maxRequestBytes);

  let formData;
  try {
    const requestObj = new Request('http://localhost/api/projects/import', {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: rawBody,
    });
    formData = await requestObj.formData();
  } catch {
    throw new ValidationError(
      'Não foi possível processar os dados do envio. Selecione o arquivo e tente novamente.',
      400,
      'INVALID_MULTIPART_BODY'
    );
  }

  const uploadedEntry = formData.get('file');
  if (!uploadedEntry || typeof uploadedEntry === 'string') {
    throw new ValidationError(
      'Nenhum arquivo foi anexado. Selecione um arquivo .llsp3 para importar.',
      400,
      'MISSING_FILE'
    );
  }

  const fileBuffer = Buffer.from(await uploadedEntry.arrayBuffer());
  const { safeFileName, containerType } = validateUploadedFile(
    uploadedEntry.name,
    fileBuffer
  );

  const analysisResult = analyzeSpikeProject({
    safeFileName,
    containerType,
    buffer: fileBuffer,
  });

  const savedProject = await saveImportedProject({
    safeFileName,
    buffer: fileBuffer,
    analysisResult,
  });

  sendJson(res, 201, {
    message:
      savedProject.analysisStatus === 'complete'
        ? 'Projeto importado e analisado com sucesso!'
        : 'Projeto importado com observações na análise estrutural.',
    project: savedProject,
  });
}

export async function routeApiRequest(req, res) {
  const url = new URL(req.url || '/', 'http://localhost');
  const pathname = url.pathname;

  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, {
        status: 'ok',
        team: 'Equipe Tech Era',
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/projects') {
      const projects = await listStoredProjects();
      sendJson(res, 200, { projects });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/projects/import') {
      await handleImportProject(req, res);
      return;
    }

    if (pathname.startsWith('/api/projects/')) {
      const projectPath = pathname.slice('/api/projects/'.length);
      const isMicroPythonRoute = projectPath.endsWith('/micropython');
      const projectId = isMicroPythonRoute
        ? projectPath.slice(0, -'/micropython'.length)
        : projectPath;
      if (!UUID_REGEX.test(projectId)) {
        throw new ValidationError(
          'Identificador de projeto inválido.',
          400,
          'INVALID_PROJECT_ID'
        );
      }

      if (req.method === 'GET' && isMicroPythonRoute) {
        const project = await getStoredProjectById(projectId);
        if (!project) {
          throw new ValidationError(
            'Projeto não encontrado no armazenamento da equipe.',
            404,
            'PROJECT_NOT_FOUND'
          );
        }

        sendJson(res, 200, {
          projectId,
          generation: generateMicroPythonFromIR(project.interpretation),
        });
        return;
      }

      if (req.method === 'GET' && !isMicroPythonRoute) {
        const project = await getStoredProjectById(projectId);
        if (!project) {
          throw new ValidationError(
            'Projeto não encontrado no armazenamento da equipe.',
            404,
            'PROJECT_NOT_FOUND'
          );
        }
        sendJson(res, 200, { project });
        return;
      }

      if (req.method === 'DELETE') {
        const deleted = await deleteStoredProject(projectId);
        if (!deleted) {
          throw new ValidationError(
            'Projeto não encontrado para remoção.',
            404,
            'PROJECT_NOT_FOUND'
          );
        }
        sendJson(res, 200, {
          deleted: true,
          message: 'Projeto removido da biblioteca da equipe.',
        });
        return;
      }
    }

    sendJson(res, 404, {
      error: 'Recurso não encontrado.',
      code: 'NOT_FOUND',
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      sendJson(res, err.statusCode, {
        error: err.message,
        code: err.code,
      });
      return;
    }

    // Never expose internal filesystem paths or stack traces to clients
    console.error('[Tech Era Studio API] Erro inesperado:', err?.name || 'Error');
    sendJson(res, 500, {
      error:
        'Ocorreu um erro interno ao processar a solicitação. Tente novamente.',
      code: 'INTERNAL_ERROR',
    });
  }
}
