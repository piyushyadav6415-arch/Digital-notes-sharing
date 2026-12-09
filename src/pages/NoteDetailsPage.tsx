import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Loader2,
  Sparkles,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { REPORT_REASONS } from '../lib/constants';
import {
  AcademicNote,
  AiNoteAnalysis,
  analyzeNoteWithAiApi,
  fetchAuthorizedPdfBlob,
  formatBytes,
  formatTimestamp,
  submitNoteReport,
} from '../lib/notes-api';

interface NoteDetailsPageProps {
  note: AcademicNote;
  isBookmarked: boolean;
  onBack: () => void;
  onDownload: (note: AcademicNote) => void;
  onToggleBookmark: (note: AcademicNote) => void;
  onRequireAuth: () => void;
}

export function NoteDetailsPage({
  note,
  isBookmarked,
  onBack,
  onDownload,
  onToggleBookmark,
  onRequireAuth,
}: NoteDetailsPageProps) {
  const { user, token } = useAuth();
  const { showToast } = useToast();

  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [aiAnalysis, setAiAnalysis] = useState<AiNoteAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    const loadPdf = async () => {
      setPdfLoading(true);
      setPdfError(null);
      try {
        const blob = await fetchAuthorizedPdfBlob(note.id, 'preview', token);
        if (!cancelled) {
          objectUrl = URL.createObjectURL(blob);
          setPdfBlobUrl(objectUrl);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setPdfError(err instanceof Error ? err.message : 'Unable to preview PDF.');
        }
      } finally {
        if (!cancelled) {
          setPdfLoading(false);
        }
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [note.id, token]);

  const handleAnalyzeWithAi = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await analyzeNoteWithAiApi(note.id, token);
      setAiAnalysis(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI analysis is currently unavailable.';
      setAiError(msg);
      showToast(msg, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubmittingReport(true);
    try {
      await submitNoteReport(note.id, reportReason, reportDetails, token);
      showToast('Report submitted. Class representatives will review this note.', 'success');
      setReportOpen(false);
      setReportDetails('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to submit report.', 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  const statusMeta =
    note.status === 'APPROVED'
      ? { icon: CheckCircle2, label: 'Approved for Public Access', cls: 'text-emerald-700 dark:text-emerald-400' }
      : note.status === 'REJECTED'
      ? { icon: XCircle, label: 'Rejected', cls: 'text-red-700 dark:text-red-400' }
      : { icon: Clock, label: 'Pending Review', cls: 'text-amber-700 dark:text-amber-400' };
  const StatusIcon = statusMeta.icon;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Notes
        </button>

        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.cls}`}>
          <StatusIcon className="h-4 w-4" />
          {statusMeta.label}
        </span>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <p className="text-xs font-semibold text-violet-700 dark:text-violet-400">
              {note.subject}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
              {note.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
              <span>{note.course}</span>
              <span aria-hidden="true">·</span>
              <span>{note.semester}</span>
              <span aria-hidden="true">·</span>
              <span>{note.unit}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatBytes(note.fileSize)}</span>
            </div>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
              {note.description}
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-col gap-2.5 shrink-0">
            {note.status === 'APPROVED' && (
              <button
                type="button"
                onClick={() => onDownload(note)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                Download PDF
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleBookmark(note)}
              className={`inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isBookmarked
                  ? 'border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? 'Bookmarked' : 'Bookmark Note'}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onRequireAuth();
                } else {
                  setReportOpen(true);
                }
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Flag className="h-3.5 w-3.5" />
              Report Content
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-5 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Uploaded By</span>
            <span className="mt-1 inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <User className="h-3.5 w-3.5 text-blue-600" />
              {note.uploaderName}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Upload Date</span>
            <span className="mt-1 block font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatTimestamp(note.createdAt)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Engagement</span>
            <span className="mt-1 block font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {note.downloadCount} downloads · {note.bookmarkCount} bookmarks
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">SHA-256 Checksum</span>
            <span className="mt-1 block font-mono text-slate-700 dark:text-slate-300 truncate" title={note.fileSha256}>
              {note.fileSha256.slice(0, 18)}...
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              <FileText className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <span className="truncate">{note.originalFileName}</span>
            </div>
            {pdfBlobUrl && (
              <a
                href={pdfBlobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Open PDF
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div className="h-[540px] bg-slate-100 dark:bg-slate-950 flex items-center justify-center">
            {pdfLoading && (
              <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                <span className="text-xs font-medium">Loading PDF document...</span>
              </div>
            )}
            {!pdfLoading && pdfError && (
              <div className="max-w-sm text-center p-6 space-y-2">
                <AlertCircle className="h-7 w-7 text-red-600 mx-auto" />
                <p className="text-sm text-slate-700 dark:text-slate-300">{pdfError}</p>
              </div>
            )}
            {!pdfLoading && !pdfError && pdfBlobUrl && (
              <iframe
                src={pdfBlobUrl}
                title={`Preview of ${note.title}`}
                className="w-full h-full border-0"
              />
            )}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Sparkles className="h-4 w-4 text-violet-700 dark:text-violet-400" />
              <span>AI Study Companion</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Generate a study summary, key exam topics, practice questions, and revision points from this PDF.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAnalyzeWithAi}
            disabled={aiLoading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-violet-700 hover:bg-violet-800 text-white px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {aiLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {aiLoading ? 'Analyzing PDF Content...' : aiAnalysis ? 'Regenerate AI Summary' : 'Analyze Notes with AI'}
          </button>

          {aiError && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200">
              {aiError}
            </div>
          )}

          {aiAnalysis && (
            <div className="space-y-5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                Live AI Study Guide ({aiAnalysis.model})
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Summary
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {aiAnalysis.summary}
                </p>
              </div>

              {aiAnalysis.importantTopics.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Important Topics
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200 list-disc pl-5">
                    {aiAnalysis.importantTopics.map((topic, idx) => (
                      <li key={idx}>{topic}</li>
                    ))}
                  </ul>
                </div>
              )}

              {aiAnalysis.practiceQuestions.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Exam Practice Questions
                  </h3>
                  <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-decimal pl-5">
                    {aiAnalysis.practiceQuestions.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ol>
                </div>
              )}

              {aiAnalysis.revisionNotes.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Quick Revision Notes
                  </h3>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-5">
                    {aiAnalysis.revisionNotes.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {aiAnalysis.keywords.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Key Terms & Keywords
                  </h3>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {aiAnalysis.keywords.join(' · ')}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Report Inappropriate Content
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Reason
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Additional Details (Optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe what needs attention..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {submittingReport && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
