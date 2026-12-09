import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Flag,
  History,
  Loader2,
  ShieldAlert,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { PdfPreviewModal } from '../components/PdfPreviewModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  AcademicNote,
  approveNoteDecision,
  fetchAllUsersForAdmin,
  fetchPendingNotesForReview,
  fetchReportsForReview,
  fetchReviewHistory,
  formatBytes,
  formatTimestamp,
  rejectNoteDecision,
  ReportRecord,
  ReviewHistoryRecord,
  updateReportStatusApi,
  updateUserRoleApi,
  UserProfile,
  UserRole,
} from '../lib/notes-api';

interface ReviewDashboardPageProps {
  onRefreshGlobal: () => void;
}

export function ReviewDashboardPage({ onRefreshGlobal }: ReviewDashboardPageProps) {
  const { user, token } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'pending' | 'reports' | 'history' | 'users'>('pending');
  const [pendingNotes, setPendingNotes] = useState<AcademicNote[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewHistoryRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [previewNote, setPreviewNote] = useState<AcademicNote | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AcademicNote | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const isReviewerOrAdmin = user?.role === 'REVIEWER' || user?.role === 'ADMIN';
  const isAdmin = user?.role === 'ADMIN';

  const loadDashboard = useCallback(async () => {
    if (!isReviewerOrAdmin || !user) return;
    setLoading(true);
    try {
      const [pendingData, reportsData, reviewsData, usersData] = await Promise.all([
        fetchPendingNotesForReview(token),
        fetchReportsForReview(token),
        fetchReviewHistory(token),
        isAdmin ? fetchAllUsersForAdmin(token) : Promise.resolve([]),
      ]);
      setPendingNotes(pendingData);
      setReports(reportsData);
      setReviews(reviewsData);
      setUsers(usersData);
    } catch (err) {
      console.error('Failed to load reviewer dashboard:', err);
      showToast('Failed to load review queue.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isReviewerOrAdmin, isAdmin, user, token, showToast]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (!isReviewerOrAdmin || !user) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <ShieldAlert className="h-10 w-10 text-red-600 mx-auto" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Reviewer Authorization Required
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Only Class Representatives (Reviewers) and Administrators can access the moderation and approval queue.
        </p>
      </div>
    );
  }

  const handleApprove = async (note: AcademicNote) => {
    setProcessingId(note.id);
    try {
      await approveNoteDecision(note.id, token);
      showToast(`Approved "${note.title}" for public access.`, 'success');
      await loadDashboard();
      onRefreshGlobal();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Approval failed.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectionReason.trim().length < 5) {
      showToast('Please provide a clear rejection reason (at least 5 characters).', 'error');
      return;
    }
    setProcessingId(rejectTarget.id);
    try {
      await rejectNoteDecision(rejectTarget.id, rejectionReason.trim(), token);
      showToast(`Rejected "${rejectTarget.title}".`, 'info');
      setRejectTarget(null);
      setRejectionReason('');
      await loadDashboard();
      onRefreshGlobal();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Rejection failed.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleResolveReport = async (reportId: string, status: 'RESOLVED' | 'DISMISSED') => {
    setProcessingId(reportId);
    try {
      await updateReportStatusApi(reportId, status, token);
      showToast(`Report marked as ${status.toLowerCase()}.`, 'success');
      await loadDashboard();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update report.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRoleChange = async (targetUserId: string, newRole: UserRole) => {
    try {
      await updateUserRoleApi(targetUserId, newRole, token);
      showToast(`Updated user role to ${newRole}.`, 'success');
      await loadDashboard();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update role.', 'error');
    }
  };

  const openReportsCount = reports.filter((r) => r.status === 'OPEN').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Review & Moderation Dashboard
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Inspect uploaded PDFs, approve quality notes, manage content reports, and audit decisions.
        </p>
      </div>

      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setTab('pending')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            tab === 'pending'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Pending Queue ({pendingNotes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            tab === 'reports'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Reports ({openReportsCount} open)
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            tab === 'history'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Review History ({reviews.length})
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'users'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            User Roles ({users.length})
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      ) : tab === 'pending' ? (
        pendingNotes.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
            <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              All caught up! No pending notes in the queue.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingNotes.map((note) => (
              <div
                key={note.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-2 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-violet-700 dark:text-violet-400">
                      {note.subject}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{note.course}</span>
                    <span aria-hidden="true">·</span>
                    <span>{note.semester}</span>
                    <span aria-hidden="true">·</span>
                    <span>{note.unit}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {note.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{note.description}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>Contributor: {note.uploaderName}</span>
                    <span aria-hidden="true">·</span>
                    <span>File: {note.originalFileName} ({formatBytes(note.fileSize)})</span>
                    <span aria-hidden="true">·</span>
                    <span>Submitted: {formatTimestamp(note.createdAt)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewNote(note)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApprove(note)}
                    disabled={processingId === note.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    {processingId === note.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectTarget(note);
                      setRejectionReason('');
                    }}
                    disabled={processingId === note.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'reports' ? (
        reports.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
            <Flag className="h-8 w-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No content reports filed.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-red-700 dark:text-red-400">
                      {rep.reason}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize text-slate-500 dark:text-slate-400">
                      Status: {rep.status.toLowerCase()}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Note: {rep.noteTitle}
                  </p>
                  {rep.details && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">{rep.details}</p>
                  )}
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Reported by {rep.reporterName} · {formatTimestamp(rep.createdAt)}
                  </p>
                </div>

                {isAdmin && rep.status === 'OPEN' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep.id, 'RESOLVED')}
                      disabled={processingId === rep.id}
                      className="rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-3 py-1.5 text-xs font-semibold"
                    >
                      Mark Resolved
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep.id, 'DISMISSED')}
                      disabled={processingId === rep.id}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : tab === 'history' ? (
        reviews.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
            <History className="h-8 w-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No review actions recorded yet.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {reviews.map((rev) => (
              <div key={rev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {rev.noteTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Reviewed by {rev.reviewerName} · {formatTimestamp(rev.reviewedAt)}
                    {rev.rejectionReason ? ` · Reason: ${rev.rejectionReason}` : ''}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold capitalize ${
                    rev.action === 'APPROVED'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {rev.action.toLowerCase()}
                </span>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Student ID</th>
                <th className="px-4 py-3 font-semibold">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                    <span className="inline-flex items-center gap-2">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {u.fullName}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.email}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {u.studentId}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      disabled={u.id === user.id}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 disabled:opacity-50"
                    >
                      <option value="STUDENT">Student Contributor</option>
                      <option value="REVIEWER">Class Representative / Reviewer</option>
                      <option value="ADMIN">Administrator</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PdfPreviewModal note={previewNote} onClose={() => setPreviewNote(null)} />

      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Reject Submission
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRejectSubmit} className="p-5 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Provide constructive feedback so <span className="font-semibold">{rejectTarget.uploaderName}</span> knows why{' '}
                <span className="font-semibold">{rejectTarget.title}</span> was rejected.
              </p>
              <textarea
                rows={3}
                required
                maxLength={500}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g., Missing Unit 3 diagrams or scanned pages are blurry."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingId === rejectTarget.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {processingId === rejectTarget.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
