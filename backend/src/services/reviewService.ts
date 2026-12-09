import crypto from 'node:crypto';
import { getDatabase } from '../config/database.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import { NoteDto } from './notesService.ts';

export interface ReviewHistoryDto {
  id: string;
  noteId: string;
  noteTitle: string;
  reviewerId: string;
  reviewerName: string;
  action: 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  reviewedAt: string;
}

export function listPendingNotes(): NoteDto[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT
        n.id, n.uploaderId, u.fullName AS uploaderName, u.studentId AS uploaderStudentId,
        n.title, n.description, n.course, n.semester, n.subject, n.unit,
        n.originalFileName, n.fileSize, n.fileSha256,
        n.status, n.rejectionReason, n.downloadCount, n.createdAt, n.updatedAt,
        0 AS bookmarkCount, 0 AS isBookmarked
      FROM notes n
      INNER JOIN users u ON u.id = n.uploaderId
      WHERE n.status = 'PENDING'
      ORDER BY n.createdAt ASC`
    )
    .all() as unknown as Array<Omit<NoteDto, 'isBookmarked'> & { isBookmarked: number }>;

  return rows.map((r) => ({ ...r, isBookmarked: false }));
}

export function reviewNote(
  noteId: string,
  reviewerId: string,
  action: 'APPROVED' | 'REJECTED',
  rejectionReason?: string
): { noteId: string; status: 'APPROVED' | 'REJECTED'; rejectionReason: string | null } {
  const db = getDatabase();
  const note = db.prepare('SELECT id, status FROM notes WHERE id = ?').get(noteId) as
    | { id: string; status: string }
    | undefined;

  if (!note) {
    throw new AppError(404, 'Note not found.');
  }
  if (note.status !== 'PENDING') {
    throw new AppError(409, `Note has already been reviewed (current status: ${note.status}).`);
  }

  const now = new Date().toISOString();
  const reasonValue = action === 'REJECTED' ? (rejectionReason || '').trim() : null;

  db.exec('BEGIN');
  try {
    db.prepare(
      'UPDATE notes SET status = ?, rejectionReason = ?, updatedAt = ? WHERE id = ?'
    ).run(action, reasonValue, now, noteId);

    db.prepare(
      `INSERT INTO review_history (id, noteId, reviewerId, action, rejectionReason, reviewedAt)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(`rev_${crypto.randomUUID()}`, noteId, reviewerId, action, reasonValue, now);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { noteId, status: action, rejectionReason: reasonValue };
}

export function listReviewHistory(): ReviewHistoryDto[] {
  const db = getDatabase();
  return db
    .prepare(
      `SELECT
        r.id, r.noteId, n.title AS noteTitle, r.reviewerId, u.fullName AS reviewerName,
        r.action, r.rejectionReason, r.reviewedAt
      FROM review_history r
      INNER JOIN notes n ON n.id = r.noteId
      INNER JOIN users u ON u.id = r.reviewerId
      ORDER BY r.reviewedAt DESC
      LIMIT 100`
    )
    .all() as unknown as ReviewHistoryDto[];
}
