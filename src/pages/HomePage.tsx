import React from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileUp, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import {
  AI_SYNTHESIS_IMAGE,
  HERO_LIBRARY_IMAGE,
  PEER_REVIEW_IMAGE,
  SUBJECTS,
} from '../lib/constants';
import { AcademicNote, PlatformStats } from '../lib/notes-api';

interface HomePageProps {
  stats: PlatformStats;
  recentNotes: AcademicNote[];
  bookmarkedIds: Set<string>;
  loading: boolean;
  onNavigateBrowse: (subjectFilter?: string) => void;
  onNavigateUpload: () => void;
  onOpenDetails: (note: AcademicNote) => void;
  onDownload: (note: AcademicNote) => void;
  onToggleBookmark: (note: AcademicNote) => void;
}

export function HomePage({
  stats,
  recentNotes,
  bookmarkedIds,
  loading,
  onNavigateBrowse,
  onNavigateUpload,
  onOpenDetails,
  onDownload,
  onToggleBookmark,
}: HomePageProps) {
  const subjectCounts = recentNotes.reduce<Record<string, number>>((acc, n) => {
    acc[n.subject] = (acc[n.subject] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-10">
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
              <BookOpen className="h-4 w-4" />
              <span>GLA University · Digital Notes Sharing Platform</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12] [text-wrap:balance]">
              Verified academic notes organized by course, semester, and unit.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Upload class PDFs, pass peer quality review by class representatives, bookmark exam-ready units, and generate instant AI study summaries in one centralized student library.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateBrowse()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <Search className="h-4 w-4" />
              Search Notes
            </button>
            <button
              type="button"
              onClick={onNavigateUpload}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <FileUp className="h-4 w-4 text-violet-700 dark:text-violet-400" />
              Upload Notes
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-gradient-to-br from-blue-900 via-indigo-900 to-violet-900 min-h-[260px]">
          <img
            src={HERO_LIBRARY_IMAGE}
            alt="Students studying with laptops and lecture notebooks in a modern university library atrium"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:h-full"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-6 text-white">
            <p className="text-sm font-semibold">Peer-Reviewed Student Repository</p>
            <p className="text-xs text-slate-200 mt-1">
              Every uploaded PDF is verified for genuine file signature before entering review.
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Notes Uploaded
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.totalUploadedNotes}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Registered Users
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.totalRegisteredUsers}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Approved Notes Ready
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-blue-700 dark:text-blue-400 tabular-nums">
            {stats.totalApprovedNotes}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Note Downloads
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-violet-700 dark:text-violet-400 tabular-nums">
            {stats.totalDownloads}
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Popular Subjects
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Jump directly to unit-wise approved PDFs for core courses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateBrowse()}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            View all subjects
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {SUBJECTS.slice(0, 5).map((subject) => {
            const count = subjectCounts[subject] || 0;
            return (
              <button
                key={subject}
                type="button"
                onClick={() => onNavigateBrowse(subject)}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-blue-400 dark:hover:border-blue-600 transition-colors"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                  {subject}
                </p>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {count} {count === 1 ? 'note' : 'notes'} available
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Recently Approved Notes
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Reviewed by class representatives and ready to preview or download.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateBrowse()}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Browse repository
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 animate-pulse space-y-3"
              >
                <div className="h-3 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-1/2 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-12 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            ))}
          </div>
        ) : recentNotes.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              No approved notes published yet
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Be the first student to upload a verified PDF lecture note for review.
            </p>
            <button
              type="button"
              onClick={onNavigateUpload}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-sm font-medium transition-colors"
            >
              <FileUp className="h-4 w-4" />
              Upload First Note
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {recentNotes.slice(0, 6).map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                isBookmarked={bookmarkedIds.has(note.id)}
                onOpenDetails={onOpenDetails}
                onDownload={onDownload}
                onToggleBookmark={onToggleBookmark}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            How It Works
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Built with strict PDF file-signature checks, peer moderation, and AI-assisted study synthesis.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 sm:grid-cols-5">
            <div className="sm:col-span-2 bg-slate-100 dark:bg-slate-800 min-h-[180px]">
              <img
                src={PEER_REVIEW_IMAGE}
                alt="Organized printed computer science lecture notes and diagrams"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <div className="sm:col-span-3 p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-blue-400">
                <ShieldCheck className="h-4 w-4" />
                <span>01. Upload & Peer Verification</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Students upload PDFs tagged by Course, Semester, Subject, and Unit. Our server inspects file magic bytes to block disguised executables before routing submissions to Class Representatives for approval.
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Only approved notes become publicly downloadable</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 sm:grid-cols-5">
            <div className="sm:col-span-2 bg-slate-100 dark:bg-slate-800 min-h-[180px]">
              <img
                src={AI_SYNTHESIS_IMAGE}
                alt="Structured academic study outlines and topic synthesis cards"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <div className="sm:col-span-3 p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-400">
                <Sparkles className="h-4 w-4" />
                <span>02. AI Study Companion & Personal Library</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Open any note to preview the PDF inline, extract concise AI summaries, exam practice questions, and revision notes, and keep your bookmarks and downloads synced in My Library.
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Instant search across all verified courses and units</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
