import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  Loader2,
  LogIn,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COURSES, SEMESTERS, SUBJECTS, UNITS } from '../lib/constants';
import {
  AcademicNote,
  createNoteRecordApi,
  formatBytes,
  StoredFilePayload,
  uploadPdfOnlyWithProgress,
} from '../lib/notes-api';

interface UploadNotePageProps {
  onRequireAuth: () => void;
  onUploadComplete: () => void;
  onOpenDetails: (note: AcademicNote) => void;
  onOpenLibrary: () => void;
}

export function UploadNotePage({
  onRequireAuth,
  onUploadComplete,
  onOpenDetails,
  onOpenLibrary,
}: UploadNotePageProps) {
  const { user, token } = useAuth();
  const { showToast } = useToast();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState<string>(COURSES[0]);
  const [semester, setSemester] = useState<string>(SEMESTERS[2]);
  const [subject, setSubject] = useState<string>(SUBJECTS[0]);
  const [customSubject, setCustomSubject] = useState('');
  const [unit, setUnit] = useState<string>(UNITS[0]);
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [savedFile, setSavedFile] = useState<StoredFilePayload | null>(null);

  const [fileUploading, setFileUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submittedNote, setSubmittedNote] = useState<AcademicNote | null>(null);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
        <div className="h-12 w-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center mx-auto">
          <LogIn className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Sign in to Upload Academic Notes
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Student authentication is required to submit PDF notes for Class Representative verification.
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

  const handleFilePick = async (file: File | null) => {
    setError(null);
    setSubmittedNote(null);

    if (!file) {
      setSelectedFile(null);
      setSavedFile(null);
      setProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only .pdf documents are accepted. Please select a valid PDF file.');
      setSelectedFile(null);
      setSavedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setError('Selected file exceeds the 15 MB maximum upload size.');
      setSelectedFile(null);
      setSavedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setSelectedFile(file);
    setSavedFile(null);
    setFileUploading(true);
    setProgress(5);

    try {
      const stored = await uploadPdfOnlyWithProgress(file, token, setProgress);
      setSavedFile(stored);
      showToast(`File "${stored.originalFileName}" validated and saved to server.`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to save PDF file.';
      setError(msg);
      setSelectedFile(null);
      setSavedFile(null);
      setProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
      showToast(msg, 'error');
    } finally {
      setFileUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNote(null);

    const resolvedSubject = subject === '__custom__' ? customSubject.trim() : subject;
    if (title.trim().length < 3) {
      setError('Note Title must be at least 3 characters.');
      return;
    }
    if (resolvedSubject.length < 2) {
      setError('Please enter a valid Subject name.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Description must be at least 10 characters explaining what the notes cover.');
      return;
    }
    if (!selectedFile) {
      setError('Please attach a valid PDF document.');
      return;
    }
    if (fileUploading) {
      setError('Please wait a moment while your PDF finishes saving.');
      return;
    }

    setSubmitting(true);

    try {
      let fileToLink = savedFile;
      if (!fileToLink) {
        fileToLink = await uploadPdfOnlyWithProgress(selectedFile, token, setProgress);
        setSavedFile(fileToLink);
      }

      const result = await createNoteRecordApi(
        {
          ...fileToLink,
          title,
          course,
          semester,
          subject: resolvedSubject,
          unit,
          description,
        },
        token
      );

      setSubmittedNote(result.note);
      showToast(result.message, 'success');

      setTitle('');
      setDescription('');
      setCustomSubject('');
      setSelectedFile(null);
      setSavedFile(null);
      setProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      onUploadComplete();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to submit notes.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Upload Academic Notes
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Every PDF you attach is immediately verified and saved on the server before review submission.
        </p>
      </div>

      {submittedNote && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-5 text-emerald-900 dark:text-emerald-200 space-y-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                Your notes &quot;{submittedNote.title}&quot; ({submittedNote.originalFileName}) have been saved and submitted for review.
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                File saved ({formatBytes(submittedNote.fileSize)}) · Status: Pending Review. You can preview it right away or view it inside My Library.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pl-8">
            <button
              type="button"
              onClick={() => onOpenDetails(submittedNote)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 text-xs font-semibold transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview Saved PDF
            </button>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/60 dark:hover:bg-slate-800 transition-colors"
            >
              <BookMarked className="h-3.5 w-3.5" />
              Open My Library
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-4 text-red-800 dark:text-red-200">
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5"
      >
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
            Note Title
          </label>
          <input
            type="text"
            required
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., AVL Trees, Rotations & B-Tree Indexing Complete Notes"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              Course
            </label>
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {COURSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              Semester
            </label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              Subject
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {SUBJECTS.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
              <option value="__custom__">Other Subject (Type Custom)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              Unit
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {subject === '__custom__' && (
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              Custom Subject Name
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={customSubject}
              onChange={(e) => setCustomSubject(e.target.value)}
              placeholder="e.g., Compiler Design"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
            Description
          </label>
          <textarea
            rows={4}
            required
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summarize the key topics, derivations, diagrams, or exam questions covered in this PDF..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
            PDF Document (Max 15 MB)
          </label>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFilePick(e.dataTransfer.files?.[0] || null);
            }}
            className="rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-6 text-center space-y-3"
          >
            {selectedFile ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-left">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-5 w-5 text-blue-700 dark:text-blue-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatBytes(selectedFile.size)}
                      {savedFile && (
                        <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-medium">
                          · Saved on server
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleFilePick(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Remove selected file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <FileUp className="h-8 w-8 text-blue-700 dark:text-blue-400 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Drag and drop your PDF here, or browse from device
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Files are saved immediately upon selection. Disguised executables and scripts are rejected.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors"
                >
                  Choose PDF File
                </button>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => void handleFilePick(e.target.files?.[0] || null)}
              className="hidden"
            />
          </div>
        </div>

        {(fileUploading || (progress > 0 && progress < 100)) && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
              <span>Validating PDF signature & saving file...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-700 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <span>New uploads are placed in Pending status for reviewer approval.</span>
          </div>

          <button
            type="submit"
            disabled={submitting || fileUploading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-6 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileUp className="h-4 w-4" />
            )}
            {submitting ? 'Submitting...' : 'Submit for Review'}
          </button>
        </div>
      </form>
    </div>
  );
}
