import crypto from 'node:crypto';
import { getDatabase } from '../config/database.ts';
import { AuthUserContext } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import { removeStoredPdf } from './fileService.ts';

export type NoteStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface NoteDto {
  id: string;
  uploaderId: string;
  uploaderName: string;
  uploaderStudentId: string;
  title: string;
  description: string;
  course: string;
  semester: string;
  subject: string;
  unit: string;
  originalFileName: string;
  fileSize: number;
  fileSha256: string;
  status: NoteStatus;
  rejectionReason: string | null;
  downloadCount: number;
  bookmarkCount: number;
  isBookmarked: boolean;
  createdAt: string;
  updatedAt: string;
}

interface InternalNoteRow extends NoteDto {
  storagePath: string;
}

function toPublicNote(row: InternalNoteRow): NoteDto {
  const { storagePath: _hidden, ...safe } = row;
  return {
    ...safe,
    isBookmarked: Boolean(row.isBookmarked),
  };
}

const BASE_NOTE_SELECT = `
  SELECT
    n.id, n.uploaderId, u.fullName AS uploaderName, u.studentId AS uploaderStudentId,
    n.title, n.description, n.course, n.semester, n.subject, n.unit,
    n.storagePath, n.originalFileName, n.fileSize, n.fileSha256,
    n.status, n.rejectionReason, n.downloadCount, n.createdAt, n.updatedAt,
    (SELECT COUNT(*) FROM bookmarks b WHERE b.noteId = n.id) AS bookmarkCount,
    CASE WHEN ? IS NOT NULL AND EXISTS (
      SELECT 1 FROM bookmarks b2 WHERE b2.noteId = n.id AND b2.userId = ?
    ) THEN 1 ELSE 0 END AS isBookmarked
  FROM notes n
  INNER JOIN users u ON u.id = n.uploaderId
`;

export function listApprovedNotes(filters: {
  search?: string;
  course?: string;
  semester?: string;
  subject?: string;
  unit?: string;
  sort?: string;
  page?: number;
  limit?: number;
  currentUserId?: string;
}): {
  notes: NoteDto[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
} {
  const db = getDatabase();
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 20));
  const offset = (page - 1) * limit;

  const whereClauses: string[] = [`n.status = 'APPROVED'`];
  const whereParams: Array<string | number> = [];

  if (filters.course?.trim()) {
    whereClauses.push('n.course = ?');
    whereParams.push(filters.course.trim());
  }
  if (filters.semester?.trim()) {
    whereClauses.push('n.semester = ?');
    whereParams.push(filters.semester.trim());
  }
  if (filters.subject?.trim()) {
    whereClauses.push('n.subject = ?');
    whereParams.push(filters.subject.trim());
  }
  if (filters.unit?.trim()) {
    whereClauses.push('n.unit = ?');
    whereParams.push(filters.unit.trim());
  }
  if (filters.search?.trim()) {
    const pattern = `%${filters.search.trim().toLowerCase()}%`;
    whereClauses.push(
      '(LOWER(n.title) LIKE ? OR LOWER(n.subject) LIKE ? OR LOWER(n.description) LIKE ? OR LOWER(u.fullName) LIKE ?)'
    );
    whereParams.push(pattern, pattern, pattern, pattern);
  }

  const whereSql = whereClauses.join(' AND ');
  const orderBy =
    filters.sort === 'popular'
      ? 'n.downloadCount DESC, n.createdAt DESC'
      : 'n.createdAt DESC';

  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS total FROM notes n INNER JOIN users u ON u.id = n.uploaderId WHERE ${whereSql}`
    )
    .get(...whereParams) as { total: number };

  const uid = filters.currentUserId ?? null;
  const rows = db
    .prepare(`${BASE_NOTE_SELECT} WHERE ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .all(uid, uid, ...whereParams, limit, offset) as unknown as InternalNoteRow[];

  return {
    notes: rows.map(toPublicNote),
    pagination: {
      page,
      limit,
      total: countRow.total,
      totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
    },
  };
}

export function getNoteDetails(noteId: string, currentUser?: AuthUserContext): NoteDto {
  const db = getDatabase();
  const uid = currentUser?.id ?? null;
  const row = db
    .prepare(`${BASE_NOTE_SELECT} WHERE n.id = ?`)
    .get(uid, uid, noteId) as unknown as InternalNoteRow | undefined;

  if (!row) {
    throw new AppError(404, 'Note not found.');
  }

  const isOwner = currentUser?.id === row.uploaderId;
  const isMod = currentUser?.role === 'REVIEWER' || currentUser?.role === 'ADMIN';

  if (row.status !== 'APPROVED' && !isOwner && !isMod) {
    throw new AppError(403, 'You do not have permission to view this unapproved note.');
  }

  return toPublicNote(row);
}

export function createNote(
  uploaderId: string,
  input: {
    title: string;
    description: string;
    course: string;
    semester: string;
    subject: string;
    unit: string;
    storagePath: string;
    originalFileName: string;
    fileSize: number;
    fileSha256: string;
  }
): NoteDto {
  const db = getDatabase();
  const id = `note_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO notes (
      id, uploaderId, title, description, course, semester, subject, unit,
      storagePath, originalFileName, fileSize, fileSha256, status, downloadCount, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 0, ?, ?)`
  ).run(
    id,
    uploaderId,
    input.title,
    input.description,
    input.course,
    input.semester,
    input.subject,
    input.unit,
    input.storagePath,
    input.originalFileName,
    input.fileSize,
    input.fileSha256,
    now,
    now
  );

  const row = db
    .prepare(`${BASE_NOTE_SELECT} WHERE n.id = ?`)
    .get(uploaderId, uploaderId, id) as unknown as InternalNoteRow;
  return toPublicNote(row);
}

export function updateNote(
  noteId: string,
  currentUser: AuthUserContext,
  input: Partial<{
    title: string;
    description: string;
    course: string;
    semester: string;
    subject: string;
    unit: string;
  }>
): NoteDto {
  const db = getDatabase();
  const existing = db.prepare('SELECT id, uploaderId, status FROM notes WHERE id = ?').get(noteId) as
    | { id: string; uploaderId: string; status: NoteStatus }
    | undefined;

  if (!existing) {
    throw new AppError(404, 'Note not found.');
  }

  const isAdmin = currentUser.role === 'ADMIN';
  const isOwner = existing.uploaderId === currentUser.id;
  if (!isAdmin && !isOwner) {
    throw new AppError(403, 'You are not authorized to edit this note.');
  }
  if (!isAdmin && existing.status === 'APPROVED') {
    throw new AppError(403, 'Approved notes cannot be modified by contributors.');
  }

  const updates: string[] = [];
  const params: Array<string> = [];

  for (const field of ['title', 'description', 'course', 'semester', 'subject', 'unit'] as const) {
    const val = input[field];
    if (typeof val === 'string') {
      updates.push(`${field} = ?`);
      params.push(val);
    }
  }

  updates.push('updatedAt = ?');
  params.push(new Date().toISOString(), noteId);

  db.prepare(`UPDATE notes SET ${updates.join(', ')} WHERE id = ?`).run(...params);

  return getNoteDetails(noteId, currentUser);
}

export function deleteNote(noteId: string, currentUser: AuthUserContext): void {
  const db = getDatabase();
  const existing = db
    .prepare('SELECT id, uploaderId, status, storagePath FROM notes WHERE id = ?')
    .get(noteId) as
    | { id: string; uploaderId: string; status: NoteStatus; storagePath: string }
    | undefined;

  if (!existing) {
    throw new AppError(404, 'Note not found.');
  }

  const isAdmin = currentUser.role === 'ADMIN';
  const isOwner = existing.uploaderId === currentUser.id;
  if (!isAdmin && !isOwner) {
    throw new AppError(403, 'You are not authorized to delete this note.');
  }
  if (!isAdmin && existing.status === 'APPROVED') {
    throw new AppError(403, 'Approved notes can only be deleted by an administrator.');
  }

  db.prepare('DELETE FROM notes WHERE id = ?').run(noteId);
  removeStoredPdf(existing.storagePath);
}

export function getAuthorizedFileForDownload(
  noteId: string,
  currentUser?: AuthUserContext
): { storagePath: string; originalFileName: string } {
  const db = getDatabase();
  const row = db
    .prepare('SELECT id, status, storagePath, originalFileName FROM notes WHERE id = ?')
    .get(noteId) as
    | { id: string; status: NoteStatus; storagePath: string; originalFileName: string }
    | undefined;

  if (!row) {
    throw new AppError(404, 'Note not found.');
  }

  if (row.status !== 'APPROVED') {
    throw new AppError(403, 'Only approved notes can be downloaded.');
  }

  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    db.prepare('UPDATE notes SET downloadCount = downloadCount + 1, updatedAt = ? WHERE id = ?').run(
      now,
      noteId
    );
    if (currentUser) {
      db.prepare(
        'INSERT INTO download_history (id, userId, noteId, downloadedAt) VALUES (?, ?, ?, ?)'
      ).run(`dl_${crypto.randomUUID()}`, currentUser.id, noteId, now);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    storagePath: row.storagePath,
    originalFileName: row.originalFileName,
  };
}

export function getAuthorizedFileForPreview(
  noteId: string,
  currentUser?: AuthUserContext
): { storagePath: string; originalFileName: string } {
  const db = getDatabase();
  const row = db
    .prepare('SELECT id, uploaderId, status, storagePath, originalFileName FROM notes WHERE id = ?')
    .get(noteId) as
    | {
        id: string;
        uploaderId: string;
        status: NoteStatus;
        storagePath: string;
        originalFileName: string;
      }
    | undefined;

  if (!row) {
    throw new AppError(404, 'Note not found.');
  }

  const isOwner = currentUser?.id === row.uploaderId;
  const isMod = currentUser?.role === 'REVIEWER' || currentUser?.role === 'ADMIN';
  if (row.status !== 'APPROVED' && !isOwner && !isMod) {
    throw new AppError(403, 'Preview restricted: note is awaiting reviewer approval.');
  }

  return {
    storagePath: row.storagePath,
    originalFileName: row.originalFileName,
  };
}

export function getNoteStoragePathForAi(noteId: string, currentUser?: AuthUserContext): {
  storagePath: string;
  title: string;
  subject: string;
  course: string;
  semester: string;
  unit: string;
  description: string;
} {
  const db = getDatabase();
  const row = db
    .prepare(
      'SELECT id, uploaderId, status, storagePath, title, subject, course, semester, unit, description FROM notes WHERE id = ?'
    )
    .get(noteId) as
    | {
        id: string;
        uploaderId: string;
        status: NoteStatus;
        storagePath: string;
        title: string;
        subject: string;
        course: string;
        semester: string;
        unit: string;
        description: string;
      }
    | undefined;

  if (!row) {
    throw new AppError(404, 'Note not found.');
  }

  const isOwner = currentUser?.id === row.uploaderId;
  const isMod = currentUser?.role === 'REVIEWER' || currentUser?.role === 'ADMIN';
  if (row.status !== 'APPROVED' && !isOwner && !isMod) {
    throw new AppError(403, 'Access denied for this note.');
  }

  return row;
}
