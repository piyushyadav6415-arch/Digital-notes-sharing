import React from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  XCircle,
} from 'lucide-react';
import { AcademicNote, formatBytes, formatTimestamp } from '../lib/notes-api';

interface NoteCardProps {
  note: AcademicNote;
  isBookmarked: boolean;
  onOpenDetails: (note: AcademicNote) => void;
  onDownload: (note: AcademicNote) => void;
  onToggleBookmark: (note: AcademicNote) => void;
  showStatus?: boolean;
}

export function NoteCard({
  note,
  isBookmarked,
  onOpenDetails,
  onDownload,
  onToggleBookmark,
  showStatus = false,
}: NoteCardProps) {
  const statusDisplay =
    note.status === 'APPROVED'
      ? { icon: CheckCircle2, label: 'Approved', cls: 'text-emerald-700 dark:text-emerald-400' }
      : note.status === 'REJECTED'
      ? { icon: XCircle, label: 'Rejected', cls: 'text-red-700 dark:text-red-400' }
      : { icon: Clock, label: 'Pending Review', cls: 'text-amber-700 dark:text-amber-400' };

  const StatusIcon = statusDisplay.icon;

  return (
    <article className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 transition-transform duration-150 hover:-translate-y-0.5 hover:border-blue-300 dark:hover:border-blue-700">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="text-xs font-medium text-violet-700 dark:text-violet-400 truncate">
            {note.subject}
          </div>
          {showStatus && (
            <span className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${statusDisplay.cls}`}>
              <StatusIcon className="h-3.5 w-3.5" />
              {statusDisplay.label}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenDetails(note)}
          className="text-left block w-full"
        >
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors line-clamp-2">
            {note.title}
          </h3>
        </button>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span>{note.course}</span>
          <span aria-hidden="true">·</span>
          <span>{note.semester}</span>
          <span aria-hidden="true">·</span>
          <span>{note.unit}</span>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
          {note.description}
        </p>

        {showStatus && note.status === 'REJECTED' && note.rejectionReason && (
          <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 rounded-lg px-3 py-2 border border-red-200 dark:border-red-900/50">
            Rejection note: {note.rejectionReason}
          </p>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate max-w-[55%]">By {note.uploaderName}</span>
          <span className="tabular-nums shrink-0">{formatTimestamp(note.createdAt)}</span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3.5 w-3.5" />
              {formatBytes(note.fileSize)}
            </span>
            <span>{note.downloadCount} downloads</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(note)}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark note'}
              title={isBookmarked ? 'Bookmarked' : 'Bookmark note'}
              className={`inline-flex items-center justify-center rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isBookmarked
                  ? 'border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>

            {note.status === 'APPROVED' && (
              <button
                type="button"
                onClick={() => onDownload(note)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenDetails(note)}
              aria-label="View note details"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 px-2.5 py-1.5 text-xs font-medium transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
