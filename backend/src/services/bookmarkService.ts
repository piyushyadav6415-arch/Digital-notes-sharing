import crypto from 'node:crypto';
import { getDatabase } from '../config/database.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import { NoteDto } from './notesService.ts';

export function addBookmark(userId: string, noteId: string): { bookmarked: true; bookmarkCount: number } {
  const db = getDatabase();
  const note = db.prepare('SELECT id, status FROM notes WHERE id = ?').get(noteId) as
    | { id: string; status: string }
    | undefined;

  if (!note) {
    throw new AppError(404, 'Note not found.');
  }
  if (note.status !== 'APPROVED') {
    throw new AppError(403, 'Only approved notes can be bookmarked.');
  }

  const existing = db
    .prepare('SELECT id FROM bookmarks WHERE userId = ? AND noteId = ?')
    .get(userId, noteId) as { id: string } | undefined;

  if (existing) {
    throw new AppError(409, 'This note is already bookmarked.');
  }

  db.prepare('INSERT INTO bookmarks (id, userId, noteId, createdAt) VALUES (?, ?, ?, ?)').run(
    `bm_${crypto.randomUUID()}`,
    userId,
    noteId,
    new Date().toISOString()
  );

  const count = (
    db.prepare('SELECT COUNT(*) AS cnt FROM bookmarks WHERE noteId = ?').get(noteId) as { cnt: number }
  ).cnt;

  return { bookmarked: true, bookmarkCount: count };
}

export function removeBookmark(userId: string, noteId: string): { bookmarked: false; bookmarkCount: number } {
  const db = getDatabase();
  const existing = db
    .prepare('SELECT id FROM bookmarks WHERE userId = ? AND noteId = ?')
    .get(userId, noteId) as { id: string } | undefined;

  if (!existing) {
    throw new AppError(404, 'Bookmark not found.');
  }

  db.prepare('DELETE FROM bookmarks WHERE id = ?').run(existing.id);

  const count = (
    db.prepare('SELECT COUNT(*) AS cnt FROM bookmarks WHERE noteId = ?').get(noteId) as { cnt: number }
  ).cnt;

  return { bookmarked: false, bookmarkCount: count };
}

export function listUserBookmarks(userId: string): NoteDto[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT
        n.id, n.uploaderId, u.fullName AS uploaderName, u.studentId AS uploaderStudentId,
        n.title, n.description, n.course, n.semester, n.subject, n.unit,
        n.originalFileName, n.fileSize, n.fileSha256,
        n.status, n.rejectionReason, n.downloadCount, n.createdAt, n.updatedAt,
        (SELECT COUNT(*) FROM bookmarks b2 WHERE b2.noteId = n.id) AS bookmarkCount,
        1 AS isBookmarked
      FROM bookmarks b
      INNER JOIN notes n ON n.id = b.noteId
      INNER JOIN users u ON u.id = n.uploaderId
      WHERE b.userId = ?
      ORDER BY b.createdAt DESC`
    )
    .all(userId) as unknown as Array<Omit<NoteDto, 'isBookmarked'> & { isBookmarked: number }>;

  return rows.map((r) => ({ ...r, isBookmarked: true }));
}
