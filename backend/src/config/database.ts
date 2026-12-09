import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { env } from './environment.ts';

let dbInstance: DatabaseSync | null = null;
let initializedPath: string | null = null;
let testPathOverride: string | null = null;

export function getDatabase(customPath?: string): DatabaseSync {
  const targetPath = customPath || testPathOverride || env.DATABASE_FILE;
  if (dbInstance && initializedPath === targetPath) {
    return dbInstance;
  }

  if (targetPath !== ':memory:') {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (targetPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  initSchema(db);

  dbInstance = db;
  initializedPath = targetPath;
  return db;
}

export function resetDatabaseForTests(testDbPath = ':memory:'): DatabaseSync {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close error
    }
    dbInstance = null;
    initializedPath = null;
  }
  testPathOverride = testDbPath;
  return getDatabase(testDbPath);
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      fullName TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      studentId TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('STUDENT', 'REVIEWER', 'ADMIN')),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti TEXT PRIMARY KEY,
      expiresAt INTEGER NOT NULL,
      revokedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      uploaderId TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      course TEXT NOT NULL,
      semester TEXT NOT NULL,
      subject TEXT NOT NULL,
      unit TEXT NOT NULL,
      storagePath TEXT NOT NULL UNIQUE,
      originalFileName TEXT NOT NULL,
      fileSize INTEGER NOT NULL,
      fileSha256 TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
      rejectionReason TEXT,
      downloadCount INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (uploaderId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notes_status ON notes(status);
    CREATE INDEX IF NOT EXISTS idx_notes_taxonomy ON notes(course, semester, subject, unit);
    CREATE INDEX IF NOT EXISTS idx_notes_uploader ON notes(uploaderId);
    CREATE INDEX IF NOT EXISTS idx_notes_created ON notes(createdAt);

    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      noteId TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      UNIQUE (userId, noteId),
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (noteId) REFERENCES notes(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(userId);
    CREATE INDEX IF NOT EXISTS idx_bookmarks_note ON bookmarks(noteId);

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      noteId TEXT NOT NULL,
      reason TEXT NOT NULL,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED', 'DISMISSED')),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (noteId) REFERENCES notes(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
    CREATE INDEX IF NOT EXISTS idx_reports_note ON reports(noteId);

    CREATE TABLE IF NOT EXISTS download_history (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      noteId TEXT NOT NULL,
      downloadedAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (noteId) REFERENCES notes(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_downloads_user ON download_history(userId);
    CREATE INDEX IF NOT EXISTS idx_downloads_note ON download_history(noteId);

    CREATE TABLE IF NOT EXISTS review_history (
      id TEXT PRIMARY KEY,
      noteId TEXT NOT NULL,
      reviewerId TEXT NOT NULL,
      action TEXT NOT NULL CHECK (action IN ('APPROVED', 'REJECTED')),
      rejectionReason TEXT,
      reviewedAt TEXT NOT NULL,
      FOREIGN KEY (noteId) REFERENCES notes(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewerId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_reviews_note ON review_history(noteId);
    CREATE INDEX IF NOT EXISTS idx_reviews_reviewer ON review_history(reviewerId);
  `);
}
