import React, { useEffect, useState } from 'react';
import { AlertCircle, Download, Loader2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AcademicNote, fetchAuthorizedPdfBlob } from '../lib/notes-api';

interface PdfPreviewModalProps {
  note: AcademicNote | null;
  onClose: () => void;
  onDownload?: (note: AcademicNote) => void;
}

export function PdfPreviewModal({ note, onClose, onDownload }: PdfPreviewModalProps) {
  const { token } = useAuth();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!note) {
      setBlobUrl(null);
      return;
    }

    let revoked = false;
    let createdUrl: string | null = null;

    const loadPreview = async () => {
      setLoading(true);
      setError(null);
      try {
        const blob = await fetchAuthorizedPdfBlob(note.id, 'preview', token);
        if (!revoked) {
          createdUrl = URL.createObjectURL(blob);
          setBlobUrl(createdUrl);
        }
      } catch (err: unknown) {
        if (!revoked) {
          setError(err instanceof Error ? err.message : 'Unable to load PDF preview.');
        }
      } finally {
        if (!revoked) {
          setLoading(false);
        }
      }
    };

    void loadPreview();

    return () => {
      revoked = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [note, token]);

  if (!note) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="PDF Document Preview"
    >
      <div className="w-full max-w-5xl h-[86vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {note.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {note.originalFileName} · {note.subject} · {note.unit}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onDownload && note.status === 'APPROVED' && (
              <button
                type="button"
                onClick={() => onDownload(note)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-3 py-1.5 text-xs font-medium transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Close preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
          {loading && (
            <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <span className="text-sm font-medium">Loading secure PDF preview...</span>
            </div>
          )}
          {!loading && error && (
            <div className="max-w-md text-center space-y-2 p-6">
              <AlertCircle className="h-8 w-8 text-red-600 mx-auto" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{error}</p>
            </div>
          )}
          {!loading && !error && blobUrl && (
            <iframe
              src={blobUrl}
              title={note.title}
              className="w-full h-full border-0"
            />
          )}
        </div>
      </div>
    </div>
  );
}
