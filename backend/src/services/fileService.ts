import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/environment.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import {
  ensureUploadDirectory,
  resolveSafeUploadPath,
  validatePdfUpload,
} from '../utils/fileValidation.ts';

export interface StoredFileMeta {
  storagePath: string;
  originalFileName: string;
  fileSize: number;
  fileSha256: string;
}

export function storePdfBuffer(file: Express.Multer.File): StoredFileMeta {
  const validation = validatePdfUpload(
    file.buffer,
    file.originalname,
    file.mimetype,
    env.MAX_FILE_SIZE
  );

  if (!validation.valid || !validation.sha256) {
    throw new AppError(
      400,
      validation.error || 'Uploaded file failed PDF security validation.',
      validation.detectedType ? { detectedType: validation.detectedType } : undefined
    );
  }

  ensureUploadDirectory(env.UPLOAD_DIRECTORY);

  const storagePath = `note_${crypto.randomUUID()}.pdf`;
  const resolved = resolveSafeUploadPath(storagePath, env.UPLOAD_DIRECTORY);
  if (!resolved) {
    throw new AppError(500, 'Failed to allocate secure file path.');
  }

  fs.writeFileSync(resolved, file.buffer);

  const safeOriginalName = path
    .basename(file.originalname)
    .replace(/[^a-zA-Z0-9._\- ]/g, '_')
    .slice(0, 180);

  return {
    storagePath,
    originalFileName: safeOriginalName,
    fileSize: file.buffer.length,
    fileSha256: validation.sha256,
  };
}

export function getReadablePdfStream(storagePath: string): {
  stream: fs.ReadStream;
  resolvedPath: string;
} {
  const resolvedPath = resolveSafeUploadPath(storagePath, env.UPLOAD_DIRECTORY);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    throw new AppError(404, 'PDF document could not be found in storage.');
  }
  return {
    stream: fs.createReadStream(resolvedPath),
    resolvedPath,
  };
}

export function readPdfBytes(storagePath: string): Buffer {
  const resolvedPath = resolveSafeUploadPath(storagePath, env.UPLOAD_DIRECTORY);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    throw new AppError(404, 'PDF document could not be found in storage.');
  }
  return fs.readFileSync(resolvedPath);
}

export function removeStoredPdf(storagePath: string): void {
  const resolvedPath = resolveSafeUploadPath(storagePath, env.UPLOAD_DIRECTORY);
  if (resolvedPath && fs.existsSync(resolvedPath)) {
    fs.unlinkSync(resolvedPath);
  }
}
