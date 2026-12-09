import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

function resolveJwtSecret(): string {
  const fromEnv = (process.env.JWT_SECRET || '').trim();
  if (fromEnv.length >= 16) {
    return fromEnv;
  }
  if (process.env.NODE_ENV === 'test') {
    return crypto.randomBytes(32).toString('hex');
  }
  const secretFile = path.resolve(process.cwd(), 'backend/data/.jwt-secret');
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= 32) {
        return existing;
      }
    }
    fs.mkdirSync(path.dirname(secretFile), { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 3000),
  JWT_SECRET: resolveJwtSecret(),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',
  APP_URL: process.env.APP_URL || 'http://localhost:3000',
  UPLOAD_DIRECTORY: path.resolve(
    process.cwd(),
    process.env.UPLOAD_DIRECTORY || 'backend/uploads'
  ),
  DATABASE_FILE: path.resolve(
    process.cwd(),
    process.env.SQLITE_DB_PATH || 'backend/data/notesphere.db'
  ),
  MAX_FILE_SIZE: Number(process.env.MAX_FILE_SIZE || 15 * 1024 * 1024),
  AI_API_KEY: (() => {
    const k = (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || '').trim();
    return k && k !== 'MY_GEMINI_API_KEY' && k.length > 10 ? k : '';
  })(),
};
