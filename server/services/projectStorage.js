import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  ANALYSIS_DIR,
  DATA_DIR,
  PROJECTS_INDEX_PATH,
  UPLOADS_DIR,
} from '../config.js';
import { interpretSpikeProjectJson } from './blockInterpreter.js';

let indexMutationQueue = Promise.resolve();

function withIndexLock(task) {
  const run = indexMutationQueue.then(task, task);
  indexMutationQueue = run.catch(() => {});
  return run;
}

async function ensureStorageDirectories() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(ANALYSIS_DIR, { recursive: true });
}

async function readProjectsIndex() {
  await ensureStorageDirectories();
  try {
    const raw = await fs.readFile(PROJECTS_INDEX_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function writeProjectsIndex(projects) {
  await ensureStorageDirectories();
  const tempPath = `${PROJECTS_INDEX_PATH}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(projects, null, 2), 'utf8');
  await fs.rename(tempPath, PROJECTS_INDEX_PATH);
}

/**
 * Strips any internal server path details before sending project data to clients.
 */
function toPublicProjectRecord(record, interpretation = undefined) {
  const base = {
    id: record.id,
    originalFileName: record.originalFileName,
    storageKey: record.storageKey,
    fileSize: record.fileSize,
    importedAt: record.importedAt,
    analysisStatus: record.analysisStatus,
    analysisStatusLabel: record.analysisStatusLabel,
    metadata: record.metadata,
    analysisSummary: record.analysisSummary,
  };

  if (interpretation !== undefined) {
    base.interpretation = interpretation;
  }

  return base;
}

/**
 * Persists the original .llsp3 binary, the full discovered analysis payload & IR,
 * and the project metadata index entry.
 */
export async function saveImportedProject({
  safeFileName,
  buffer,
  analysisResult,
}) {
  await ensureStorageDirectories();

  const id = crypto.randomUUID();
  const storageKey = `${id}.llsp3`;
  const uploadPath = path.join(UPLOADS_DIR, storageKey);
  const analysisPath = path.join(ANALYSIS_DIR, `${id}.json`);

  await fs.writeFile(uploadPath, buffer);
  await fs.writeFile(
    analysisPath,
    JSON.stringify(
      {
        projectId: id,
        originalFileName: safeFileName,
        importedAt: new Date().toISOString(),
        ...analysisResult.preservedAnalysisPayload,
      },
      null,
      2
    ),
    'utf8'
  );

  const record = {
    id,
    originalFileName: safeFileName,
    storageKey,
    fileSize: buffer.length,
    importedAt: new Date().toISOString(),
    analysisStatus: analysisResult.analysisStatus,
    analysisStatusLabel: analysisResult.analysisStatusLabel,
    metadata: analysisResult.metadata,
    analysisSummary: analysisResult.analysisSummary,
  };

  await withIndexLock(async () => {
    const existing = await readProjectsIndex();
    const updated = [record, ...existing];
    await writeProjectsIndex(updated);
  });

  return toPublicProjectRecord(record, analysisResult.interpretation ?? null);
}

export async function listStoredProjects() {
  const projects = await readProjectsIndex();
  return projects.map((item) => toPublicProjectRecord(item));
}

export async function getStoredProjectById(projectId) {
  if (!projectId || typeof projectId !== 'string') return null;
  const projects = await readProjectsIndex();
  const found = projects.find((item) => item.id === projectId);
  if (!found) return null;

  let interpretation = null;
  try {
    const analysisPath = path.join(
      ANALYSIS_DIR,
      `${path.basename(projectId)}.json`
    );
    const rawAnalysis = await fs.readFile(analysisPath, 'utf8');
    const parsedAnalysis = JSON.parse(rawAnalysis);

    if (parsedAnalysis.interpretation) {
      interpretation = parsedAnalysis.interpretation;
    } else if (parsedAnalysis.parsedJsonDocuments) {
      // Backfill interpretation on read for Stage 2 stored projects without altering the original .llsp3
      for (const [docPath, doc] of Object.entries(
        parsedAnalysis.parsedJsonDocuments
      )) {
        if (doc && typeof doc === 'object' && Array.isArray(doc.targets)) {
          interpretation = interpretSpikeProjectJson({
            projectJson: doc,
            outerManifest:
              parsedAnalysis.parsedJsonDocuments['manifest.json'] ||
              found.metadata,
            monitors:
              parsedAnalysis.parsedJsonDocuments['monitors.json'] || null,
            sourcePath: docPath,
          });
          break;
        }
      }
    }
  } catch {
    interpretation = null;
  }

  return toPublicProjectRecord(found, interpretation);
}

export async function deleteStoredProject(projectId) {
  if (!projectId || typeof projectId !== 'string') return false;

  const target = await withIndexLock(async () => {
    const projects = await readProjectsIndex();
    const found = projects.find((item) => item.id === projectId);
    if (!found) return null;

    const remaining = projects.filter((item) => item.id !== projectId);
    await writeProjectsIndex(remaining);
    return found;
  });

  if (!target) return false;

  const safeKey = path.basename(target.storageKey || `${projectId}.llsp3`);
  await fs.rm(path.join(UPLOADS_DIR, safeKey), { force: true });
  await fs.rm(path.join(ANALYSIS_DIR, `${path.basename(projectId)}.json`), {
    force: true,
  });

  return true;
}
