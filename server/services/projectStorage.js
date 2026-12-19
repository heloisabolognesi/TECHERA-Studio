import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { ANALYSIS_DIR, DATA_DIR, PROJECTS_INDEX_PATH, UPLOADS_DIR } from '../config.js';
import { interpretSpikeProjectJson } from './blockInterpreter.js';
import { isDatabaseConfigured, query, withTransaction } from './postgres.js';

let indexMutationQueue = Promise.resolve();
function withIndexLock(task) { const run = indexMutationQueue.then(task, task); indexMutationQueue = run.catch(() => {}); return run; }
async function ensureStorageDirectories() { await fs.mkdir(DATA_DIR, { recursive: true }); await fs.mkdir(UPLOADS_DIR, { recursive: true }); await fs.mkdir(ANALYSIS_DIR, { recursive: true }); }
async function readProjectsIndex() { await ensureStorageDirectories(); try { const raw = await fs.readFile(PROJECTS_INDEX_PATH, 'utf8'); const parsed = JSON.parse(raw); return Array.isArray(parsed) ? parsed : []; } catch (err) { if (err?.code === 'ENOENT') return []; throw err; } }
async function writeProjectsIndex(projects) { await ensureStorageDirectories(); const tempPath = `${PROJECTS_INDEX_PATH}.${crypto.randomUUID()}.tmp`; await fs.writeFile(tempPath, JSON.stringify(projects, null, 2), 'utf8'); await fs.rename(tempPath, PROJECTS_INDEX_PATH); }
function toPublicProjectRecord(record, interpretation = undefined) { const base = { id: record.id, originalFileName: record.originalFileName, storageKey: record.storageKey, fileSize: record.fileSize, importedAt: record.importedAt, analysisStatus: record.analysisStatus, analysisStatusLabel: record.analysisStatusLabel, metadata: record.metadata, analysisSummary: record.analysisSummary }; if (interpretation !== undefined) base.interpretation = interpretation; return base; }
function fromProjectRow(row, includeInterpretation = false) { return toPublicProjectRecord({ id: row.id, originalFileName: row.original_file_name, storageKey: row.storage_key, fileSize: row.file_size, importedAt: row.imported_at.toISOString(), analysisStatus: row.analysis_status, analysisStatusLabel: row.analysis_status_label, metadata: row.metadata, analysisSummary: row.analysis_summary }, includeInterpretation ? row.interpretation : undefined); }

export async function saveImportedProject({ safeFileName, buffer, analysisResult }) {
  await ensureStorageDirectories(); const id = crypto.randomUUID(); const storageKey = `${id}.llsp3`; const uploadPath = path.join(UPLOADS_DIR, storageKey); const analysisPath = path.join(ANALYSIS_DIR, `${id}.json`); const importedAt = new Date().toISOString();
  await fs.writeFile(uploadPath, buffer); await fs.writeFile(analysisPath, JSON.stringify({ projectId: id, originalFileName: safeFileName, importedAt, ...analysisResult.preservedAnalysisPayload }, null, 2), 'utf8');
  const record = { id, originalFileName: safeFileName, storageKey, fileSize: buffer.length, importedAt, analysisStatus: analysisResult.analysisStatus, analysisStatusLabel: analysisResult.analysisStatusLabel, metadata: analysisResult.metadata, analysisSummary: analysisResult.analysisSummary };
  if (isDatabaseConfigured()) { await query('INSERT INTO projects(id,original_file_name,storage_key,file_size,imported_at,analysis_status,analysis_status_label,metadata,analysis_summary,interpretation,source_data) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11)', [id, safeFileName, storageKey, buffer.length, importedAt, record.analysisStatus, record.analysisStatusLabel, JSON.stringify(record.metadata || {}), JSON.stringify(record.analysisSummary || {}), JSON.stringify(analysisResult.interpretation ?? null), buffer]); } else { await withIndexLock(async () => { const existing = await readProjectsIndex(); await writeProjectsIndex([record, ...existing]); }); }
  return toPublicProjectRecord(record, analysisResult.interpretation ?? null);
}

export async function listStoredProjects() { if (isDatabaseConfigured()) { const result = await query('SELECT * FROM projects ORDER BY imported_at DESC'); return result.rows.map((row) => fromProjectRow(row)); } const projects = await readProjectsIndex(); return projects.map((item) => toPublicProjectRecord(item)); }

export async function getStoredProjectById(projectId) {
  if (!projectId || typeof projectId !== 'string') return null;
  if (isDatabaseConfigured()) { const result = await query('SELECT * FROM projects WHERE id = $1', [projectId]); return result.rows[0] ? fromProjectRow(result.rows[0], true) : null; }
  const projects = await readProjectsIndex(); const found = projects.find((item) => item.id === projectId); if (!found) return null; let interpretation = null;
  try { const parsedAnalysis = JSON.parse(await fs.readFile(path.join(ANALYSIS_DIR, `${path.basename(projectId)}.json`), 'utf8')); if (parsedAnalysis.interpretation) interpretation = parsedAnalysis.interpretation; else if (parsedAnalysis.parsedJsonDocuments) for (const [docPath, doc] of Object.entries(parsedAnalysis.parsedJsonDocuments)) if (doc && typeof doc === 'object' && Array.isArray(doc.targets)) { interpretation = interpretSpikeProjectJson({ projectJson: doc, outerManifest: parsedAnalysis.parsedJsonDocuments['manifest.json'] || found.metadata, monitors: parsedAnalysis.parsedJsonDocuments['monitors.json'] || null, sourcePath: docPath }); break; } } catch { interpretation = null; }
  return toPublicProjectRecord(found, interpretation);
}

export async function deleteStoredProject(projectId) {
  if (!projectId || typeof projectId !== 'string') return false; let target;
  if (isDatabaseConfigured()) { target = await withTransaction(async (client) => { const found = await client.query('SELECT * FROM projects WHERE id = $1', [projectId]); if (!found.rows[0]) return null; await client.query('DELETE FROM projects WHERE id = $1', [projectId]); return found.rows[0]; }); } else { target = await withIndexLock(async () => { const projects = await readProjectsIndex(); const found = projects.find((item) => item.id === projectId); if (!found) return null; await writeProjectsIndex(projects.filter((item) => item.id !== projectId)); return found; }); }
  if (!target) return false; await fs.rm(path.join(UPLOADS_DIR, path.basename(target.storage_key || target.storageKey || `${projectId}.llsp3`)), { force: true }); await fs.rm(path.join(ANALYSIS_DIR, `${path.basename(projectId)}.json`), { force: true }); return true;
}
