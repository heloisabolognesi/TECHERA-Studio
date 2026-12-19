import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SERVER_PORT = Number(process.env.PORT) || 3001;
export const SERVER_HOST =
  process.env.HOST ||
  (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');

export const DATA_DIR = path.join(__dirname, 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const ANALYSIS_DIR = path.join(DATA_DIR, 'analysis');
export const PROJECTS_INDEX_PATH = path.join(DATA_DIR, 'projects.json');

export const SECURITY_LIMITS = {
  maxFileSizeBytes: 10 * 1024 * 1024, // 10 MB upload cap
  maxMultipartOverheadBytes: 512 * 1024, // 512 KB multipart header headroom
  maxEntryCount: 250, // Max entries inside a single archive
  maxEntryUncompressedBytes: 10 * 1024 * 1024, // 10 MB per archive entry
  maxTotalUncompressedBytes: 25 * 1024 * 1024, // 25 MB total extracted bytes
  maxCompressionRatio: 100, // Zip bomb ratio cap (for entries > 1 KB)
  maxJsonParseBytes: 5 * 1024 * 1024, // 5 MB max for JSON.parse
};

export const SUPPORTED_EXTENSION = '.llsp3';
