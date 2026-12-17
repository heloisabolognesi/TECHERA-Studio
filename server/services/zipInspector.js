import zlib from 'node:zlib';
import { SECURITY_LIMITS } from '../config.js';
import { ValidationError } from './fileValidator.js';

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_DIR_SIGNATURE = 0x02014b50;
const LOCAL_FILE_SIGNATURE = 0x04034b50;

/**
 * Validates an internal ZIP entry path against path traversal and unsafe patterns.
 */
export function validateArchiveEntryPath(entryPath) {
  if (typeof entryPath !== 'string' || entryPath.length === 0) {
    throw new ValidationError(
      'O pacote contém uma entrada com caminho inválido.',
      400,
      'UNSAFE_ARCHIVE_PATH'
    );
  }

  if (entryPath.includes('\0') || /[\x00-\x1f\x7f]/.test(entryPath)) {
    throw new ValidationError(
      'O pacote contém caracteres inválidos nos caminhos internos.',
      400,
      'UNSAFE_ARCHIVE_PATH'
    );
  }

  const normalized = entryPath.replace(/\\/g, '/');

  if (
    normalized.startsWith('/') ||
    /^[a-zA-Z]:/.test(normalized) ||
    normalized.split('/').includes('..')
  ) {
    throw new ValidationError(
      'Arquivo rejeitado por medida de segurança: caminho interno suspeito (tentativa de path traversal).',
      400,
      'PATH_TRAVERSAL_BLOCKED'
    );
  }

  return normalized;
}

function findEndOfCentralDirectory(buffer) {
  // EOCD is at least 22 bytes; comment can be up to 65535 bytes
  const minOffset = Math.max(0, buffer.length - (22 + 65535));
  for (let offset = buffer.length - 22; offset >= minOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === EOCD_SIGNATURE) {
      const commentLength = buffer.readUInt16LE(offset + 20);
      if (offset + 22 + commentLength === buffer.length) {
        return offset;
      }
    }
  }
  return -1;
}

/**
 * Safely inspects a ZIP buffer in memory without writing any entries to disk.
 * Enforces path traversal checks, entry count limits, CRC-32 validation,
 * and strict anti-ZIP-bomb decompression caps.
 */
export function inspectZipArchive(buffer) {
  const eocdOffset = findEndOfCentralDirectory(buffer);
  if (eocdOffset === -1) {
    throw new ValidationError(
      'O arquivo .llsp3 está corrompido ou truncado (estrutura ZIP inválida).',
      400,
      'CORRUPTED_ZIP'
    );
  }

  const diskNumber = buffer.readUInt16LE(eocdOffset + 4);
  const cdDiskNumber = buffer.readUInt16LE(eocdOffset + 6);
  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirSize = buffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (diskNumber !== 0 || cdDiskNumber !== 0) {
    throw new ValidationError(
      'Arquivos divididos em múltiplos volumes não são suportados.',
      400,
      'UNSUPPORTED_MULTIDISK_ZIP'
    );
  }

  if (totalEntries > SECURITY_LIMITS.maxEntryCount) {
    throw new ValidationError(
      `O pacote excede o limite de segurança de ${SECURITY_LIMITS.maxEntryCount} arquivos internos.`,
      400,
      'TOO_MANY_ENTRIES'
    );
  }

  if (
    centralDirOffset === 0xffffffff ||
    centralDirSize === 0xffffffff ||
    totalEntries === 0xffff
  ) {
    throw new ValidationError(
      'Arquivos ZIP64 acima do limite padrão não são suportados.',
      400,
      'ZIP64_NOT_SUPPORTED'
    );
  }

  if (
    centralDirOffset + centralDirSize > eocdOffset ||
    centralDirOffset < 0
  ) {
    throw new ValidationError(
      'O índice interno do arquivo .llsp3 está corrompido.',
      400,
      'CORRUPTED_ZIP_DIRECTORY'
    );
  }

  const entries = [];
  let cursor = centralDirOffset;
  let totalDecompressedBytes = 0;

  for (let i = 0; i < totalEntries; i += 1) {
    if (cursor + 46 > centralDirOffset + centralDirSize) {
      throw new ValidationError(
        'O índice interno do arquivo .llsp3 está incompleto ou corrompido.',
        400,
        'CORRUPTED_ZIP_ENTRY'
      );
    }

    if (buffer.readUInt32LE(cursor) !== CENTRAL_DIR_SIGNATURE) {
      throw new ValidationError(
        'Assinatura de entrada inválida no pacote .llsp3.',
        400,
        'CORRUPTED_ZIP_ENTRY'
      );
    }

    const flags = buffer.readUInt16LE(cursor + 8);
    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const expectedCrc32 = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const fileNameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const nameStart = cursor + 46;
    const nameEnd = nameStart + fileNameLength;
    const nextCursor = nameEnd + extraLength + commentLength;

    if (nextCursor > centralDirOffset + centralDirSize) {
      throw new ValidationError(
        'Metadados de entrada corrompidos no pacote .llsp3.',
        400,
        'CORRUPTED_ZIP_ENTRY'
      );
    }

    const rawEntryName = buffer.subarray(nameStart, nameEnd).toString('utf8');
    const safePath = validateArchiveEntryPath(rawEntryName);
    cursor = nextCursor;

    // Skip directory entries safely
    if (safePath.endsWith('/')) {
      continue;
    }

    // Reject encrypted entries (bit 0 of general purpose bit flag)
    if ((flags & 0x01) !== 0) {
      throw new ValidationError(
        'Arquivos .llsp3 criptografados ou protegidos por senha não são suportados.',
        400,
        'ENCRYPTED_ARCHIVE'
      );
    }

    // Check declared sizes against anti-ZIP-bomb limits
    if (uncompressedSize > SECURITY_LIMITS.maxEntryUncompressedBytes) {
      throw new ValidationError(
        'Um dos arquivos internos excede o limite de tamanho permitido após descompressão.',
        400,
        'ZIP_BOMB_ENTRY_LIMIT'
      );
    }

    if (
      uncompressedSize > 1024 &&
      (compressedSize === 0 ||
        uncompressedSize / compressedSize > SECURITY_LIMITS.maxCompressionRatio)
    ) {
      throw new ValidationError(
        'Taxa de compressão suspeita detectada (proteção contra ZIP bomb).',
        400,
        'ZIP_BOMB_RATIO'
      );
    }

    if (localHeaderOffset + 30 > centralDirOffset) {
      throw new ValidationError(
        'Posição de arquivo interno inválida no pacote .llsp3.',
        400,
        'CORRUPTED_ZIP_LOCAL_HEADER'
      );
    }

    if (buffer.readUInt32LE(localHeaderOffset) !== LOCAL_FILE_SIGNATURE) {
      throw new ValidationError(
        'Cabeçalho local inválido no pacote .llsp3.',
        400,
        'CORRUPTED_ZIP_LOCAL_HEADER'
      );
    }

    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > centralDirOffset) {
      throw new ValidationError(
        'Os dados compactados de um arquivo interno estão truncados ou corrompidos.',
        400,
        'TRUNCATED_ZIP_ENTRY'
      );
    }

    const compressedSlice = buffer.subarray(dataStart, dataEnd);
    let content;

    if (compressionMethod === 0) {
      // Stored (uncompressed)
      if (compressedSlice.length > SECURITY_LIMITS.maxEntryUncompressedBytes) {
        throw new ValidationError(
          'Um arquivo interno excede o limite de tamanho seguro.',
          400,
          'ZIP_BOMB_ENTRY_LIMIT'
        );
      }
      content = Buffer.from(compressedSlice);
    } else if (compressionMethod === 8) {
      // Deflate with strict C++ output byte cap
      try {
        content = zlib.inflateRawSync(compressedSlice, {
          maxOutputLength: SECURITY_LIMITS.maxEntryUncompressedBytes,
        });
      } catch (err) {
        if (err && err.code === 'ERR_BUFFER_TOO_LARGE') {
          throw new ValidationError(
            'Descompressão bloqueada: conteúdo excede o limite seguro (proteção contra ZIP bomb).',
            400,
            'ZIP_BOMB_DEFLATE_LIMIT'
          );
        }
        throw new ValidationError(
          'Falha ao descomprimir um arquivo interno do pacote .llsp3 (arquivo corrompido).',
          400,
          'CORRUPTED_DEFLATE'
        );
      }
    } else {
      throw new ValidationError(
        `Método de compressão ZIP não suportado (${compressionMethod}).`,
        400,
        'UNSUPPORTED_COMPRESSION'
      );
    }

    totalDecompressedBytes += content.length;
    if (totalDecompressedBytes > SECURITY_LIMITS.maxTotalUncompressedBytes) {
      throw new ValidationError(
        'O tamanho total extraído excede o limite de segurança permitido.',
        400,
        'ZIP_BOMB_TOTAL_LIMIT'
      );
    }

    if (
      content.length > 1024 &&
      (compressedSize === 0 ||
        content.length / compressedSize > SECURITY_LIMITS.maxCompressionRatio)
    ) {
      throw new ValidationError(
        'Taxa real de compressão suspeita detectada (proteção contra ZIP bomb).',
        400,
        'ZIP_BOMB_REAL_RATIO'
      );
    }

    // Verify CRC-32 integrity
    const actualCrc32 = zlib.crc32(content) >>> 0;
    if (actualCrc32 !== expectedCrc32) {
      throw new ValidationError(
        'Falha na verificação de integridade (CRC-32) de um arquivo interno do .llsp3.',
        400,
        'CRC_MISMATCH'
      );
    }

    entries.push({
      path: safePath,
      compressedSize,
      uncompressedSize: content.length,
      content,
    });
  }

  return {
    totalEntryCount: entries.length,
    totalDecompressedBytes,
    entries,
  };
}
