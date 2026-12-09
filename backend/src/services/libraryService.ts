import { getDatabase } from '../config/database.ts';
import { listUserBookmarks } from './bookmarkService.ts';
import { NoteDto } from './notesService.ts';

export interface DownloadHistoryItem {
  downloadId: string;
  noteId: string;
  title: string;
  subject: string;
  course: string;
  semester: string;
  unit: string;
  downloadedAt: string;
}

export function getUserUploadedNotes(userId: string): NoteDto[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT
        n.id, n.uploaderId, u.fullName AS uploaderName, u.studentId AS uploaderStudentId,
        n.title, n.description, n.course, n.semester, n.subject, n.unit,
        n.originalFileName, n.fileSize, n.fileSha256,
        n.status, n.rejectionReason, n.downloadCount, n.createdAt, n.updatedAt,
        (SELECT COUNT(*) FROM bookmarks b WHERE b.noteId = n.id) AS bookmarkCount,
        CASE WHEN EXISTS (
          SELECT 1 FROM bookmarks b2 WHERE b2.noteId = n.id AND b2.userId = ?
        ) THEN 1 ELSE 0 END AS isBookmarked
      FROM notes n
      INNER JOIN users u ON u.id = n.uploaderId
      WHERE n.uploaderId = ?
      ORDER BY n.createdAt DESC`
    )
    .all(userId, userId) as unknown as Array<Omit<NoteDto, 'isBookmarked'> & { isBookmarked: number }>;

  return rows.map((r) => ({ ...r, isBookmarked: Boolean(r.isBookmarked) }));
}

export function getUserDownloadHistory(userId: string): DownloadHistoryItem[] {
  const db = getDatabase();
  return db
    .prepare(
      `SELECT
        d.id AS downloadId, d.noteId, n.title, n.subject, n.course, n.semester, n.unit, d.downloadedAt
      FROM download_history d
      INNER JOIN notes n ON n.id = d.noteId
      WHERE d.userId = ?
      ORDER BY d.downloadedAt DESC
      LIMIT 100`
    )
    .all(userId) as unknown as DownloadHistoryItem[];
}

export function getUserLibrarySummary(userId: string) {
  const uploads = getUserUploadedNotes(userId);
  const bookmarks = listUserBookmarks(userId);
  const downloads = getUserDownloadHistory(userId);

  return {
    uploads,
    pending: uploads.filter((n) => n.status === 'PENDING'),
    approved: uploads.filter((n) => n.status === 'APPROVED'),
    rejected: uploads.filter((n) => n.status === 'REJECTED'),
    bookmarks,
    downloads,
  };
}
