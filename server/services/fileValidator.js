import path from 'node:path';
import { SECURITY_LIMITS, SUPPORTED_EXTENSION } from '../config.js';

/**
 * Custom operational error with HTTP status and safe Brazilian Portuguese message.
 */
export class ValidationError extends Error {
  constructor(message, statusCode = 400, code = 'VALIDATION_ERROR') {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const KNOWN_DISALLOWED_SIGNATURES = [
  {
    bytes: [0x4d, 0x5a],
    label: 'executável Windows (.exe/.dll)',
  },
  {
    bytes: [0x7f, 0x45, 0x4c, 0x46],
    label: 'executável ELF',
  },
  {
    bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    label: 'imagem PNG',
  },
  {
    bytes: [0xff, 0xd8, 0xff],
    label: 'imagem JPEG',
  },
  {
    bytes: [0x47, 0x49, 0x46, 0x38],
    label: 'imagem GIF',
  },
  {
    bytes: [0x25, 0x50, 0x44, 0x46, 0x2d],
    label: 'documento PDF',
  },
  {
    bytes: [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07],
    label: 'arquivo RAR',
  },
  {
    bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c],
    label: 'arquivo 7-Zip',
  },
];

const ZIP_SIGNATURES = [
  [0x50, 0x4b, 0x03, 0x04], // Local file header (standard ZIP)
  [0x50, 0x4b, 0x05, 0x06], // End of central directory (empty ZIP)
  [0x50, 0x4b, 0x07, 0x08], // Spanned / data descriptor ZIP
];

function startsWithBytes(buffer, expected) {
  if (buffer.length < expected.length) return false;
  for (let i = 0; i < expected.length; i += 1) {
    if (buffer[i] !== expected[i]) return false;
  }
  return true;
}

/**
 * Sanitizes a client-provided filename and strips any directory segments.
 */
export function sanitizeOriginalFileName(rawName) {
  if (typeof rawName !== 'string' || rawName.trim() === '') {
    throw new ValidationError(
      'Nome do arquivo ausente ou inválido.',
      400,
      'INVALID_FILENAME'
    );
  }

  if (rawName.includes('\0')) {
    throw new ValidationError(
      'O nome do arquivo contém caracteres não permitidos.',
      400,
      'INVALID_FILENAME'
    );
  }

  // Strip both Windows and POSIX directory components
  const baseName = path.win32.basename(path.posix.basename(rawName)).trim();

  if (!baseName || baseName === '.' || baseName === '..') {
    throw new ValidationError(
      'Nome do arquivo inválido.',
      400,
      'INVALID_FILENAME'
    );
  }

  // Remove control characters while preserving normal accented letters and spaces
  const cleaned = baseName.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 180);
  if (!cleaned) {
    throw new ValidationError(
      'Nome do arquivo inválido após sanitização.',
      400,
      'INVALID_FILENAME'
    );
  }

  return cleaned;
}

/**
 * Validates extension, size, and binary file signature before analysis.
 */
export function validateUploadedFile(rawFileName, buffer) {
  const safeFileName = sanitizeOriginalFileName(rawFileName);
  const ext = path.extname(safeFileName).toLowerCase();

  if (ext !== SUPPORTED_EXTENSION) {
    throw new ValidationError(
      `Formato não suportado (${ext || 'sem extensão'}). Envie apenas arquivos ${SUPPORTED_EXTENSION} criados no LEGO Education SPIKE App 3.`,
      400,
      'UNSUPPORTED_EXTENSION'
    );
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ValidationError(
      'O arquivo enviado está vazio. Selecione um projeto .llsp3 válido.',
      400,
      'EMPTY_FILE'
    );
  }

  if (buffer.length > SECURITY_LIMITS.maxFileSizeBytes) {
    const limitMb = Math.round(SECURITY_LIMITS.maxFileSizeBytes / (1024 * 1024));
    throw new ValidationError(
      `O arquivo ultrapassa o limite máximo permitido de ${limitMb} MB.`,
      413,
      'FILE_TOO_LARGE'
    );
  }

  // Reject known non-SPIKE formats that may have been renamed to .llsp3
  for (const sig of KNOWN_DISALLOWED_SIGNATURES) {
    if (startsWithBytes(buffer, sig.bytes)) {
      throw new ValidationError(
        `O conteúdo do arquivo corresponde a um(a) ${sig.label} e não a um projeto .llsp3 válido do SPIKE App 3.`,
        400,
        'DISALLOWED_SIGNATURE'
      );
    }
  }

  // Check if container is ZIP-based
  const isZip = ZIP_SIGNATURES.some((sig) => startsWithBytes(buffer, sig));
  if (isZip) {
    return {
      safeFileName,
      containerType: 'zip',
    };
  }

  // Check if content is a plain UTF-8 JSON object (some structured formats)
  const trimmedStart = buffer.subarray(0, 64).toString('utf8').trimStart();
  if (trimmedStart.startsWith('{')) {
    try {
      const parsed = JSON.parse(buffer.toString('utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return {
          safeFileName,
          containerType: 'json',
        };
      }
    } catch {
      throw new ValidationError(
        'O arquivo parece conter JSON inválido ou corrompido e não pôde ser interpretado.',
        400,
        'CORRUPTED_JSON'
      );
    }
  }

  throw new ValidationError(
    'Formato interno não reconhecido. O arquivo não possui assinatura de pacote ZIP ou estrutura válida do LEGO Education SPIKE App 3.',
    400,
    'UNRECOGNIZED_FORMAT'
  );
}
