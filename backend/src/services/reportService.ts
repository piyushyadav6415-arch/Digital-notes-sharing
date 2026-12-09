import crypto from 'node:crypto';
import { getDatabase } from '../config/database.ts';
import { AppError } from '../middleware/errorMiddleware.ts';

export interface ReportDto {
  id: string;
  userId: string;
  reporterName: string;
  noteId: string;
  noteTitle: string;
  reason: string;
  details: string | null;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  updatedAt: string;
}

export function createReport(
  userId: string,
  noteId: string,
  reason: string,
  details?: string
): ReportDto {
  const db = getDatabase();
  const note = db.prepare('SELECT id, title FROM notes WHERE id = ?').get(noteId) as
    | { id: string; title: string }
    | undefined;
  if (!note) {
    throw new AppError(404, 'Reported note does not exist.');
  }

  const id = `rep_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO reports (id, userId, noteId, reason, details, status, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, 'OPEN', ?, ?)`
  ).run(id, userId, noteId, reason, details?.trim() || null, now, now);

  return db
    .prepare(
      `SELECT r.id, r.userId, u.fullName AS reporterName, r.noteId, n.title AS noteTitle,
              r.reason, r.details, r.status, r.createdAt, r.updatedAt
       FROM reports r
       INNER JOIN users u ON u.id = r.userId
       INNER JOIN notes n ON n.id = r.noteId
       WHERE r.id = ?`
    )
    .get(id) as unknown as ReportDto;
}

export function listReports(): ReportDto[] {
  const db = getDatabase();
  return db
    .prepare(
      `SELECT r.id, r.userId, u.fullName AS reporterName, r.noteId, n.title AS noteTitle,
              r.reason, r.details, r.status, r.createdAt, r.updatedAt
       FROM reports r
       INNER JOIN users u ON u.id = r.userId
       INNER JOIN notes n ON n.id = r.noteId
       ORDER BY r.createdAt DESC
       LIMIT 100`
    )
    .all() as unknown as ReportDto[];
}

export function updateReportStatus(
  reportId: string,
  status: 'RESOLVED' | 'DISMISSED'
): ReportDto {
  const db = getDatabase();
  const existing = db.prepare('SELECT id FROM reports WHERE id = ?').get(reportId) as
    | { id: string }
    | undefined;
  if (!existing) {
    throw new AppError(404, 'Report not found.');
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE reports SET status = ?, updatedAt = ? WHERE id = ?').run(status, now, reportId);

  return db
    .prepare(
      `SELECT r.id, r.userId, u.fullName AS reporterName, r.noteId, n.title AS noteTitle,
              r.reason, r.details, r.status, r.createdAt, r.updatedAt
       FROM reports r
       INNER JOIN users u ON u.id = r.userId
       INNER JOIN notes n ON n.id = r.noteId
       WHERE r.id = ?`
    )
    .get(reportId) as unknown as ReportDto;
}
