import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  LogIn,
  Save,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  AcademicNote,
  deleteOwnNote,
  DownloadHistoryRecord,
  fetchMyLibrary,
  fetchNoteById,
  formatTimestamp,
  updateMyProfileApi,
} from '../lib/notes-api';

interface MyLibraryPageProps {
  bookmarkedIds: Set<string>;
  onOpenDetails: (note: AcademicNote) => void;
  onDownload: (note: AcademicNote) => void;
  onToggleBookmark: (note: AcademicNote) => void;
  onRequireAuth: () => void;
  onRefreshGlobal: () => void;
}

export function MyLibraryPage({
  bookmarkedIds,
  onOpenDetails,
  onDownload,
  onToggleBookmark,
  onRequireAuth,
  onRefreshGlobal,
}: MyLibraryPageProps) {
  const { user, token, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'uploads' | 'bookmarks' | 'downloads'>('uploads');
  const [uploadStatusFilter, setUploadStatusFilter] = useState<'all' | 'PENDING' | 'APPROVED' | 'REJECTED'>('all');

  const [myUploads, setMyUploads] = useState<AcademicNote[]>([]);
  const [myBookmarks, setMyBookmarks] = useState<AcademicNote[]>([]);
  const [myDownloads, setMyDownloads] = useState<DownloadHistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editStudentId, setEditStudentId] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadLibrary = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const lib = await fetchMyLibrary(token);
      setMyUploads(lib.uploads);
      setMyBookmarks(lib.bookmarks);
      setMyDownloads(lib.downloads);
    } catch (err) {
      console.error('Failed to load library:', err);
    } finally {
      setLoading(false);
    }
  }, [user, token]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    if (user) {
      setEditName(user.fullName);
      setEditStudentId(user.studentId);
    }
  }, [user]);

  const counts = useMemo(() => {
    return {
      total: myUploads.length,
      pending: myUploads.filter((n) => n.status === 'PENDING').length,
      approved: myUploads.filter((n) => n.status === 'APPROVED').length,
      rejected: myUploads.filter((n) => n.status === 'REJECTED').length,
      bookmarks: myBookmarks.length,
      downloads: myDownloads.length,
    };
  }, [myUploads, myBookmarks, myDownloads]);

  const filteredUploads = useMemo(() => {
    return myUploads.filter(
      (n) => uploadStatusFilter === 'all' || n.status === uploadStatusFilter
    );
  }, [myUploads, uploadStatusFilter]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
        <div className="h-12 w-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center mx-auto">
          <LogIn className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Sign in to View My Library
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Access your uploaded notes, track pending and rejected submissions, and view your bookmarked and downloaded PDFs.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 text-sm font-semibold transition-colors"
        >
          <LogIn className="h-4 w-4" />
          Sign In / Register
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editName.trim().length < 2 || editStudentId.trim().length < 3) {
      showToast('Full Name and Student ID must be valid.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateMyProfileApi(editName, editStudentId, token);
      await refreshProfile();
      setEditingProfile(false);
      showToast('Student profile updated.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleOpenNote = async (noteId: string) => {
    try {
      const fetched = await fetchNoteById(noteId, token);
      onOpenDetails(fetched);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to open note.', 'error');
    }
  };

  const handleDeletePending = async (noteId: string) => {
    try {
      await deleteOwnNote(noteId, token);
      showToast('Submission removed.', 'success');
      await loadLibrary();
      onRefreshGlobal();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to delete submission.', 'error');
    }
  };

  const roleLabel =
    user.role === 'ADMIN'
      ? 'Administrator'
      : user.role === 'REVIEWER'
      ? 'Class Representative / Reviewer'
      : 'Student Contributor';

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
            <User className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              {user.fullName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{user.studentId}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-blue-700 dark:text-blue-400">{roleLabel}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditingProfile((v) => !v)}
          className="self-start lg:self-auto rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          {editingProfile ? 'Cancel Edit' : 'Edit Profile'}
        </button>
      </div>

      {editingProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Student ID
            </label>
            <input
              type="text"
              required
              value={editStudentId}
              onChange={(e) => setEditStudentId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Save Changes
          </button>
        </form>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Uploaded</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {counts.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> Pending
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {counts.pending}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Approved
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {counts.approved}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-red-700 dark:text-red-400 inline-flex items-center gap-1">
            <XCircle className="h-3.5 w-3.5" /> Rejected
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {counts.rejected}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-violet-700 dark:text-violet-400 inline-flex items-center gap-1">
            <Bookmark className="h-3.5 w-3.5" /> Bookmarked
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {counts.bookmarks}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-blue-700 dark:text-blue-400 inline-flex items-center gap-1">
            <Download className="h-3.5 w-3.5" /> Downloaded
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {counts.downloads}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('uploads')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'uploads'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            My Uploaded Notes ({counts.total})
          </button>
          <button
            type="button"
            onClick={() => setTab('bookmarks')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'bookmarks'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Bookmarked Notes ({counts.bookmarks})
          </button>
          <button
            type="button"
            onClick={() => setTab('downloads')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'downloads'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Downloaded History ({counts.downloads})
          </button>
        </div>

        {tab === 'uploads' && (
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(['all', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setUploadStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  uploadStatusFilter === status
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {status === 'all' ? 'All' : status.toLowerCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      ) : tab === 'uploads' ? (
        filteredUploads.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <FileText className="h-8 w-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No {uploadStatusFilter === 'all' ? '' : uploadStatusFilter.toLowerCase()} uploaded notes found.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredUploads.map((note) => (
              <div key={note.id} className="space-y-2">
                <NoteCard
                  note={note}
                  showStatus
                  isBookmarked={bookmarkedIds.has(note.id)}
                  onOpenDetails={onOpenDetails}
                  onDownload={onDownload}
                  onToggleBookmark={onToggleBookmark}
                />
                {note.status !== 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => handleDeletePending(note.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:underline px-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Withdraw submission
                  </button>
                )}
              </div>
            ))}
          </div>
        )
      ) : tab === 'bookmarks' ? (
        myBookmarks.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <Bookmark className="h-8 w-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              You have not bookmarked any notes yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {myBookmarks.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                isBookmarked={true}
                onOpenDetails={onOpenDetails}
                onDownload={onDownload}
                onToggleBookmark={async (n) => {
                  await onToggleBookmark(n);
                  void loadLibrary();
                }}
              />
            ))}
          </div>
        )
      ) : myDownloads.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <Download className="h-8 w-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No downloads recorded yet.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {myDownloads.map((dl) => (
            <div
              key={dl.downloadId}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {dl.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {dl.subject} · {dl.course} · {dl.unit} · Downloaded {formatTimestamp(dl.downloadedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleOpenNote(dl.noteId)}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Note
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
