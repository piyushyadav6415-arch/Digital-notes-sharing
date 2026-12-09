import { getDatabase } from '../config/database.ts';
import { listApprovedNotes } from './notesService.ts';

export function getDashboardStats(currentUserId?: string) {
  const db = getDatabase();

  const totalStudents = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'STUDENT'`).get() as { cnt: number }
  ).cnt;
  const totalRegisteredUsers = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number }
  ).cnt;
  const totalUploadedNotes = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM notes`).get() as { cnt: number }
  ).cnt;
  const totalApprovedNotes = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM notes WHERE status = 'APPROVED'`).get() as {
      cnt: number;
    }
  ).cnt;
  const totalPendingNotes = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM notes WHERE status = 'PENDING'`).get() as {
      cnt: number;
    }
  ).cnt;
  const totalDownloads = (
    db
      .prepare(`SELECT COALESCE(SUM(downloadCount), 0) AS total FROM notes`)
      .get() as { total: number }
  ).total;

  const popularSubjects = db
    .prepare(
      `SELECT subject, COUNT(*) AS noteCount, COALESCE(SUM(downloadCount), 0) AS downloads
       FROM notes
       WHERE status = 'APPROVED'
       GROUP BY subject
       ORDER BY noteCount DESC, downloads DESC
       LIMIT 6`
    )
    .all() as Array<{ subject: string; noteCount: number; downloads: number }>;

  const recentApproved = listApprovedNotes({
    sort: 'latest',
    page: 1,
    limit: 6,
    currentUserId,
  }).notes;

  return {
    totalStudents,
    totalRegisteredUsers,
    totalUploadedNotes,
    totalApprovedNotes,
    totalPendingNotes,
    totalDownloads,
    popularSubjects,
    recentApprovedNotes: recentApproved,
  };
}
