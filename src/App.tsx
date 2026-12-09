import React, { useCallback, useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Compass,
  FileUp,
  Home,
  LogIn,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import './lib/firebase';
import {
  AcademicNote,
  addBookmarkApi,
  fetchApprovedNotes,
  fetchAuthorizedPdfBlob,
  fetchDashboardStats,
  fetchMyBookmarks,
  PlatformStats,
  removeBookmarkApi,
} from './lib/notes-api';
import { BrowseNotesPage } from './pages/BrowseNotesPage';
import { HomePage } from './pages/HomePage';
import { MyLibraryPage } from './pages/MyLibraryPage';
import { NoteDetailsPage } from './pages/NoteDetailsPage';
import { ReviewDashboardPage } from './pages/ReviewDashboardPage';
import { UploadNotePage } from './pages/UploadNotePage';

type ActiveView = 'home' | 'browse' | 'upload' | 'library' | 'review' | 'details';

function PlatformShell() {
  const { user, token, logout } = useAuth();
  const { showToast } = useToast();

  const [view, setView] = useState<ActiveView>('home');
  const [selectedNote, setSelectedNote] = useState<AcademicNote | null>(null);
  const [browseInitialSubject, setBrowseInitialSubject] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('gla_noteshub_theme') === 'dark';
    }
    return false;
  });

  const [approvedNotes, setApprovedNotes] = useState<AcademicNote[]>([]);
  const [stats, setStats] = useState<PlatformStats>({
    totalStudents: 0,
    totalRegisteredUsers: 0,
    totalUploadedNotes: 0,
    totalApprovedNotes: 0,
    totalPendingNotes: 0,
    totalDownloads: 0,
    popularSubjects: [],
    recentApprovedNotes: [],
  });
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [loadingPublic, setLoadingPublic] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('gla_noteshub_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('gla_noteshub_theme', 'light');
    }
  }, [darkMode]);

  const loadPublicData = useCallback(async () => {
    setLoadingPublic(true);
    try {
      const [notesRes, statsData] = await Promise.all([
        fetchApprovedNotes({ sort: 'latest', limit: 60 }, token),
        fetchDashboardStats(token),
      ]);
      setApprovedNotes(notesRes.notes);
      setStats(statsData);
    } catch (err) {
      console.error('Failed to load public notes:', err);
    } finally {
      setLoadingPublic(false);
    }
  }, [token]);

  const loadUserBookmarks = useCallback(async () => {
    if (!user) {
      setBookmarkedIds(new Set());
      return;
    }
    try {
      const list = await fetchMyBookmarks(token);
      setBookmarkedIds(new Set(list.map((b) => b.id)));
    } catch (err) {
      console.error('Failed to load bookmarks:', err);
    }
  }, [token, user]);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    void loadUserBookmarks();
  }, [loadUserBookmarks]);

  const navigateTo = (nextView: ActiveView) => {
    setView(nextView);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateBrowse = (subjectFilter?: string) => {
    setBrowseInitialSubject(subjectFilter || '');
    navigateTo('browse');
  };

  const handleOpenDetails = (note: AcademicNote) => {
    setSelectedNote(note);
    navigateTo('details');
  };

  const handleToggleBookmark = async (note: AcademicNote) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Please sign in to bookmark notes.', 'info');
      return;
    }
    const currentlyBookmarked = bookmarkedIds.has(note.id);
    const nextSet = new Set(bookmarkedIds);
    if (currentlyBookmarked) {
      nextSet.delete(note.id);
    } else {
      nextSet.add(note.id);
    }
    setBookmarkedIds(nextSet);

    try {
      if (currentlyBookmarked) {
        await removeBookmarkApi(note.id, token);
      } else {
        await addBookmarkApi(note.id, token);
      }
      showToast(
        currentlyBookmarked ? 'Removed from your bookmarks.' : 'Saved to your bookmarks.',
        'success'
      );
      void loadPublicData();
    } catch (err: unknown) {
      setBookmarkedIds(bookmarkedIds);
      showToast(err instanceof Error ? err.message : 'Unable to update bookmark.', 'error');
    }
  };

  const handleDownload = async (note: AcademicNote) => {
    if (note.status !== 'APPROVED') {
      showToast('Only approved notes can be publicly downloaded.', 'error');
      return;
    }
    try {
      const blob = await fetchAuthorizedPdfBlob(note.id, 'download', token);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = note.originalFileName || `${note.title}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Downloading "${note.originalFileName}"...`, 'success');
      void loadPublicData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const isReviewerOrAdmin = user?.role === 'REVIEWER' || user?.role === 'ADMIN';

  const navItems: Array<{
    id: ActiveView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    { id: 'home', label: 'Home', icon: Home, visible: true },
    { id: 'browse', label: 'Browse Notes', icon: Compass, visible: true },
    { id: 'upload', label: 'Upload Notes', icon: FileUp, visible: true },
    { id: 'library', label: 'My Library', icon: BookMarked, visible: true },
    { id: 'review', label: 'Review Queue', icon: ShieldCheck, visible: Boolean(isReviewerOrAdmin) },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="flex items-center gap-3 px-2 py-1 text-left w-full"
        >
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-700 to-violet-700 text-white flex items-center justify-center shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            GLA NotesHub
          </span>
        </button>

        <nav className="space-y-1" aria-label="Sidebar navigation">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const active = view === item.id || (view === 'details' && item.id === 'browse');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'browse') setBrowseInitialSubject('');
                    navigateTo(item.id);
                  }}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>
      </div>

      <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setDarkMode((d) => !d)}
          className="w-full flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <span>{darkMode ? 'Dark Mode' : 'Light Mode'}</span>
          {darkMode ? <Moon className="h-4 w-4 text-violet-400" /> : <Sun className="h-4 w-4 text-amber-500" />}
        </button>

        {user ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {user.fullName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user.role === 'REVIEWER'
                  ? 'Class Representative'
                  : user.role === 'ADMIN'
                  ? 'Administrator'
                  : 'Student Contributor'}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await logout();
                showToast('Signed out.', 'info');
                navigateTo('home');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-4 py-2.5 text-xs font-semibold transition-colors"
          >
            <LogIn className="h-4 w-4" />
            Sign In / Register
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 lg:hidden"
              >
                GLA NotesHub
              </button>
              <span className="hidden lg:inline-block font-display text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
                NoteSphere · Digital Notes Sharing Platform
              </span>
            </div>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className={`hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 ${
                  view === 'home' ? 'text-blue-700 dark:text-blue-400 font-semibold' : ''
                }`}
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => handleNavigateBrowse()}
                className={`hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 ${
                  view === 'browse' || view === 'details'
                    ? 'text-blue-700 dark:text-blue-400 font-semibold'
                    : ''
                }`}
              >
                Browse Notes
              </button>
              <button
                type="button"
                onClick={() => navigateTo('upload')}
                className={`hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 ${
                  view === 'upload' ? 'text-blue-700 dark:text-blue-400 font-semibold' : ''
                }`}
              >
                Upload
              </button>
              <button
                type="button"
                onClick={() => navigateTo('library')}
                className={`hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 ${
                  view === 'library' ? 'text-blue-700 dark:text-blue-400 font-semibold' : ''
                }`}
              >
                My Library
              </button>
            </nav>

            <div className="shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={() => navigateTo('upload')}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  Upload Notes
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8">
          {view === 'home' && (
            <HomePage
              stats={stats}
              recentNotes={approvedNotes}
              bookmarkedIds={bookmarkedIds}
              loading={loadingPublic}
              onNavigateBrowse={handleNavigateBrowse}
              onNavigateUpload={() => navigateTo('upload')}
              onOpenDetails={handleOpenDetails}
              onDownload={handleDownload}
              onToggleBookmark={handleToggleBookmark}
            />
          )}

          {view === 'browse' && (
            <BrowseNotesPage
              initialNotes={approvedNotes}
              bookmarkedIds={bookmarkedIds}
              loadingInitial={loadingPublic}
              initialSubject={browseInitialSubject}
              onOpenDetails={handleOpenDetails}
              onDownload={handleDownload}
              onToggleBookmark={handleToggleBookmark}
            />
          )}

          {view === 'upload' && (
            <UploadNotePage
              onRequireAuth={() => setAuthModalOpen(true)}
              onUploadComplete={() => void loadPublicData()}
              onOpenDetails={handleOpenDetails}
              onOpenLibrary={() => navigateTo('library')}
            />
          )}

          {view === 'library' && (
            <MyLibraryPage
              bookmarkedIds={bookmarkedIds}
              onOpenDetails={handleOpenDetails}
              onDownload={handleDownload}
              onToggleBookmark={handleToggleBookmark}
              onRequireAuth={() => setAuthModalOpen(true)}
              onRefreshGlobal={() => void loadPublicData()}
            />
          )}

          {view === 'review' && (
            <ReviewDashboardPage onRefreshGlobal={() => void loadPublicData()} />
          )}

          {view === 'details' && selectedNote && (
            <NoteDetailsPage
              note={selectedNote}
              isBookmarked={bookmarkedIds.has(selectedNote.id)}
              onBack={() => navigateTo('browse')}
              onDownload={handleDownload}
              onToggleBookmark={handleToggleBookmark}
              onRequireAuth={() => setAuthModalOpen(true)}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>NoteSphere · Digital Notes Sharing Platform</span>
            <span>Peer-verified academic PDF repository · GLA University</span>
          </div>
        </footer>
      </div>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <PlatformShell />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
