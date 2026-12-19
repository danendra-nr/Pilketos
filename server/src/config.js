import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '..');

// Minimal .env loader (zero external dependency)
const envPath = path.join(SERVER_ROOT, '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

export const config = {
  serverRoot: SERVER_ROOT,
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'pilketos-dev-jwt-secret-change-in-prod-987654321',
  tokenPepper: process.env.TOKEN_PEPPER || 'pilketos-dev-token-pepper-change-in-prod-123456789',
  dbPath: path.resolve(SERVER_ROOT, process.env.DB_PATH || './data/pilketos.sqlite'),
  statsCacheTtlMs: Number(process.env.STATS_CACHE_TTL_MS || 4000),
  uploadsDir: path.resolve(SERVER_ROOT, './uploads'),
  clientDistDir: path.resolve(SERVER_ROOT, '../client/dist'),
  defaultAdminUsername: process.env.DEFAULT_ADMIN_USERNAME || 'admin',
  defaultAdminPassword: process.env.DEFAULT_ADMIN_PASSWORD || 'admin12345',
  maxPhotoSizeBytes: 100 * 1024, // 100KB target per PRD (server enforces <= 500KB upload limit, warns if > 100KB)
  maxUploadBytes: 512 * 1024
};
