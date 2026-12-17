import path from 'node:path';
import { SECURITY_LIMITS } from '../config.js';
import { ValidationError } from './fileValidator.js';
import { inspectZipArchive } from './zipInspector.js';
import { interpretSpikeProjectJson } from './blockInterpreter.js';

const IMAGE_EXTENSIONS = new Set(['.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif']);
const AUDIO_EXTENSIONS = new Set(['.wav', '.mp3', '.ogg']);
const TEXT_EXTENSIONS = new Set(['.py', '.txt', '.xml', '.md']);
const NESTED_ARCHIVE_EXTENSIONS = new Set(['.sb3', '.zip']);

const MAX_NESTED_ARCHIVE_DEPTH = 2;

function classifyFileKind(filePath) {
  const ext = path.posix.extname(filePath).toLowerCase();
  if (ext === '.json') return 'json';
  if (NESTED_ARCHIVE_EXTENSIONS.has(ext)) return 'archive';
  if (IMAGE_EXTENSIONS.has(ext) || AUDIO_EXTENSIONS.has(ext)) return 'asset';
  if (TEXT_EXTENSIONS.has(ext)) return 'text';
  return 'binary';
}

function isZipSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  return (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
      (buffer[2] === 0x05 && buffer[3] === 0x06) ||
      (buffer[2] === 0x07 && buffer[3] === 0x08))
  );
}

function tryExtractProjectName(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;

  const candidateKeys = ['projectName', 'name', 'title', 'project_name'];
  for (const key of candidateKeys) {
    if (typeof obj[key] === 'string' && obj[key].trim().length > 0) {
      return obj[key].trim().slice(0, 120);
    }
  }

  if (obj.metadata && typeof obj.metadata === 'object') {
    const nested = tryExtractProjectName(obj.metadata);
    if (nested) return nested;
  }

  return null;
}

function extractMetadataFields(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};

  const extracted = {};
  const allowedKeys = [
    'name',
    'projectName',
    'title',
    'version',
    'appVersion',
    'hardware',
    'hub',
    'hubType',
    'lastConnectedHub',
    'lastConnectedHubType',
    'type',
    'slot',
    'created',
    'modified',
  ];

  for (const key of allowedKeys) {
    const val = obj[key];
    if (
      typeof val === 'string' ||
      typeof val === 'number' ||
      typeof val === 'boolean'
    ) {
      extracted[key] = val;
    }
  }

  return extracted;
}

/**
 * Inspects a parsed JSON object using structural discovery (no hardcoded schema).
 */
function inspectJsonStructure(jsonData) {
  const result = {
    hasMetadata: false,
    hasWorkspace: false,
    hasConfig: false,
    isScratchTargetsDoc: false,
    projectName: tryExtractProjectName(jsonData),
    metadataFields: extractMetadataFields(jsonData),
    programCount: null,
    blockCount: null,
    topLevelKeys:
      jsonData && typeof jsonData === 'object' && !Array.isArray(jsonData)
        ? Object.keys(jsonData).slice(0, 30)
        : [],
  };

  if (Object.keys(result.metadataFields).length > 0 || result.projectName) {
    result.hasMetadata = true;
  }

  if (!jsonData || typeof jsonData !== 'object') {
    return result;
  }

  const lowerKeys = new Set(result.topLevelKeys.map((k) => k.toLowerCase()));
  if (
    lowerKeys.has('config') ||
    lowerKeys.has('configuration') ||
    lowerKeys.has('settings') ||
    lowerKeys.has('manifest') ||
    lowerKeys.has('hardware')
  ) {
    result.hasConfig = true;
  }

  if (Array.isArray(jsonData.programs)) {
    result.hasWorkspace = true;
    result.programCount = jsonData.programs.length;

    let countedBlocks = 0;
    let blockFieldSeen = false;
    for (const prog of jsonData.programs) {
      if (prog && typeof prog === 'object') {
        if (Array.isArray(prog.blocks)) {
          blockFieldSeen = true;
          countedBlocks += prog.blocks.length;
        } else if (prog.blocks && typeof prog.blocks === 'object') {
          blockFieldSeen = true;
          countedBlocks += Object.keys(prog.blocks).length;
        }
      }
    }
    if (blockFieldSeen) {
      result.blockCount = countedBlocks;
    }
    return result;
  }

  if (Array.isArray(jsonData.targets)) {
    result.hasWorkspace = true;
    result.isScratchTargetsDoc = true;
    let countedBlocks = 0;
    let blockFieldSeen = false;
    let programsWithBlocks = 0;

    for (const target of jsonData.targets) {
      if (
        target &&
        typeof target === 'object' &&
        target.blocks &&
        typeof target.blocks === 'object'
      ) {
        blockFieldSeen = true;
        const count = Array.isArray(target.blocks)
          ? target.blocks.filter((b) => b && !Array.isArray(b)).length
          : Object.values(target.blocks).filter((b) => b && !Array.isArray(b)).length;
        countedBlocks += count;
        if (count > 0) programsWithBlocks += 1;
      }
    }

    if (blockFieldSeen) {
      result.blockCount = countedBlocks;
      result.programCount = Math.max(
        programsWithBlocks,
        jsonData.targets.length > 0 ? 1 : 0
      );
    }
    return result;
  }

  if (jsonData.blocks && typeof jsonData.blocks === 'object') {
    result.hasWorkspace = true;
    result.blockCount = Array.isArray(jsonData.blocks)
      ? jsonData.blocks.length
      : Object.keys(jsonData.blocks).length;
    result.programCount = 1;
    return result;
  }

  if (Array.isArray(jsonData.stacks)) {
    result.hasWorkspace = true;
    result.programCount = jsonData.stacks.length > 0 ? 1 : 0;
    let countedBlocks = 0;
    for (const stack of jsonData.stacks) {
      if (Array.isArray(stack)) countedBlocks += stack.length;
      else if (stack && Array.isArray(stack.blocks))
        countedBlocks += stack.blocks.length;
    }
    if (countedBlocks > 0 || jsonData.stacks.length === 0) {
      result.blockCount = countedBlocks;
    }
    return result;
  }

  if (jsonData.workspace && typeof jsonData.workspace === 'object') {
    result.hasWorkspace = true;
    const nested = inspectJsonStructure(jsonData.workspace);
    result.programCount = nested.programCount ?? 1;
    result.blockCount = nested.blockCount;
    return result;
  }

  return result;
}

/**
 * Analyzes a validated .llsp3 file buffer without executing any contents.
 * Supports outer ZIP packages as well as nested ZIP/SB3 archives (e.g., scratch.sb3).
 */
export function analyzeSpikeProject({ safeFileName, containerType, buffer }) {
  const internalEntries = [];
  const parsedJsonDocuments = {};
  const notes = [];

  let detectedProjectName = null;
  let mergedMetadata = {};
  let outerManifest = null;
  let monitorsDoc = null;
  let primaryProjectJson = null;
  let primaryProjectSourcePath = null;

  let hasMetadata = false;
  let hasWorkspace = false;
  let hasConfig = false;
  let programFilesDetected = 0;
  let aggregatedProgramCount = null;
  let aggregatedBlockCount = null;
  let invalidJsonCount = 0;

  const processJsonEntry = (entryPath, rawContent, byteSize) => {
    let role = 'json_data';
    let jsonTopKeys = [];

    if (byteSize > SECURITY_LIMITS.maxJsonParseBytes) {
      notes.push(
        `O arquivo JSON "${entryPath}" excedeu o limite seguro de leitura estrutural.`
      );
      return { role: 'json_oversized', jsonTopKeys };
    }

    try {
      const parsed = JSON.parse(rawContent.toString('utf8'));
      parsedJsonDocuments[entryPath] = parsed;

      const inspection = inspectJsonStructure(parsed);
      jsonTopKeys = inspection.topLevelKeys;

      const baseName = path.posix.basename(entryPath).toLowerCase();
      if (baseName === 'manifest.json' && parsed && typeof parsed === 'object') {
        outerManifest = parsed;
      } else if (baseName === 'monitors.json') {
        monitorsDoc = parsed;
      }

      if (inspection.projectName && !detectedProjectName) {
        detectedProjectName = inspection.projectName;
      }
      if (inspection.hasMetadata) {
        hasMetadata = true;
        mergedMetadata = {
          ...mergedMetadata,
          ...inspection.metadataFields,
        };
      }
      if (inspection.hasConfig) {
        hasConfig = true;
      }

      if (inspection.isScratchTargetsDoc && !primaryProjectJson) {
        primaryProjectJson = parsed;
        primaryProjectSourcePath = entryPath;
      }

      if (inspection.hasWorkspace) {
        hasWorkspace = true;
        programFilesDetected += 1;
        if (inspection.programCount !== null) {
          aggregatedProgramCount =
            (aggregatedProgramCount ?? 0) + inspection.programCount;
        }
        if (inspection.blockCount !== null) {
          aggregatedBlockCount =
            (aggregatedBlockCount ?? 0) + inspection.blockCount;
        }
      }

      if (inspection.hasWorkspace) role = 'workspace';
      else if (inspection.hasMetadata) role = 'metadata';
      else if (inspection.hasConfig) role = 'config';
    } catch {
      invalidJsonCount += 1;
      role = 'json_invalid';
      notes.push(
        `O arquivo "${entryPath}" possui extensão .json, mas não pôde ser interpretado como JSON válido.`
      );
    }

    return { role, jsonTopKeys };
  };

  const walkZipBuffer = (zipBuffer, prefix = '', depth = 0) => {
    const zipResult = inspectZipArchive(zipBuffer);

    if (depth === 0 && zipResult.totalEntryCount === 0) {
      throw new ValidationError(
        'O pacote .llsp3 está vazio e não contém arquivos internos de projeto.',
        400,
        'EMPTY_ARCHIVE'
      );
    }

    for (const entry of zipResult.entries) {
      const displayPath = prefix ? `${prefix}/${entry.path}` : entry.path;
      const kind = classifyFileKind(entry.path);
      let role = 'other';
      let jsonTopKeys = [];

      if (kind === 'archive' || (kind === 'binary' && isZipSignature(entry.content))) {
        if (depth >= MAX_NESTED_ARCHIVE_DEPTH) {
          role = 'nested_archive_skipped';
          notes.push(
            `Arquivo compactado aninhado "${displayPath}" ignorado por exceder a profundidade máxima segura.`
          );
        } else {
          role = 'nested_archive';
          internalEntries.push({
            path: displayPath,
            size: entry.uncompressedSize,
            kind: 'archive',
            role,
            topLevelKeys: [],
          });
          walkZipBuffer(entry.content, displayPath, depth + 1);
          continue;
        }
      } else if (kind === 'json') {
        const jsonRes = processJsonEntry(
          displayPath,
          entry.content,
          entry.uncompressedSize
        );
        role = jsonRes.role;
        jsonTopKeys = jsonRes.jsonTopKeys;
      } else if (kind === 'asset') {
        role = 'asset';
      } else if (kind === 'text') {
        role =
          path.posix.extname(entry.path).toLowerCase() === '.py'
            ? 'python_source'
            : 'text';
        if (role === 'python_source') {
          hasWorkspace = true;
          programFilesDetected += 1;
          aggregatedProgramCount = (aggregatedProgramCount ?? 0) + 1;
        }
      }

      internalEntries.push({
        path: displayPath,
        size: entry.uncompressedSize,
        kind,
        role,
        topLevelKeys: jsonTopKeys,
      });
    }
  };

  if (containerType === 'zip') {
    walkZipBuffer(buffer);
  } else if (containerType === 'json') {
    const jsonRes = processJsonEntry('root.json', buffer, buffer.length);
    internalEntries.push({
      path: 'root.json',
      size: buffer.length,
      kind: 'json',
      role: jsonRes.role,
      topLevelKeys: jsonRes.jsonTopKeys,
    });
  }

  const hasAnyRecognizedProjectData =
    hasMetadata ||
    hasWorkspace ||
    hasConfig ||
    Object.keys(parsedJsonDocuments).length > 0;

  if (!hasAnyRecognizedProjectData) {
    throw new ValidationError(
      'O arquivo enviado não contém metadados, configurações ou área de programação reconhecíveis de um projeto do LEGO Education SPIKE App 3.',
      400,
      'UNRECOGNIZED_PROJECT_STRUCTURE'
    );
  }

  // Run generalized structural block interpreter whenever a Scratch/SPIKE project.json is present
  let interpretation = null;
  if (primaryProjectJson) {
    interpretation = interpretSpikeProjectJson({
      projectJson: primaryProjectJson,
      outerManifest: outerManifest || mergedMetadata,
      monitors: monitorsDoc,
      sourcePath: primaryProjectSourcePath,
    });

    if (interpretation.interpreted) {
      aggregatedProgramCount = interpretation.counts.programsOrStacks;
      aggregatedBlockCount = interpretation.counts.totalBlocks;
      for (const warn of interpretation.warnings || []) {
        notes.push(warn);
      }
    }
  }

  let analysisStatus = 'complete';
  let analysisStatusLabel = 'Analisado com sucesso';

  if (!hasWorkspace) {
    analysisStatus = 'partial';
    analysisStatusLabel =
      'Analisado parcialmente (área de blocos não identificada)';
    notes.push(
      'O pacote foi validado com segurança, mas não foi possível identificar uma estrutura conhecida de área de programação ou blocos.'
    );
  } else if (aggregatedBlockCount === null) {
    analysisStatus = 'partial';
    analysisStatusLabel =
      'Analisado parcialmente (contagem de blocos não identificada)';
    notes.push(
      'A área de programação foi localizada, mas a contagem individual de blocos não pôde ser determinada com segurança.'
    );
  }

  if (invalidJsonCount > 0) {
    analysisStatus = 'partial';
    analysisStatusLabel =
      'Analisado parcialmente (há arquivos internos inválidos)';
  }

  if (!detectedProjectName) {
    notes.push('Nome interno do projeto não encontrado nos metadados analisados.');
  }

  const finalProgramCount =
    aggregatedProgramCount !== null
      ? aggregatedProgramCount
      : programFilesDetected > 0
        ? programFilesDetected
        : null;

  return {
    analysisStatus,
    analysisStatusLabel,
    metadata: {
      projectName: detectedProjectName,
      containerFormat:
        containerType === 'zip' ? 'Pacote ZIP (.llsp3)' : 'Documento JSON',
      archiveEntryCount: internalEntries.length,
      ...mergedMetadata,
    },
    analysisSummary: {
      programCount: finalProgramCount,
      blockCount: aggregatedBlockCount,
      hasMetadata,
      hasWorkspace,
      hasConfig,
      hasInterpretation: Boolean(interpretation?.interpreted),
      targetCount: interpretation?.counts?.targets ?? null,
      extensionCount: interpretation?.counts?.extensions ?? null,
      procedureCount: interpretation?.counts?.procedures ?? null,
      internalEntries,
      notes,
    },
    interpretation,
    preservedAnalysisPayload: {
      containerType,
      internalEntries,
      parsedJsonDocuments,
      interpretation,
    },
  };
}
