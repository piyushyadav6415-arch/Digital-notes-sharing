export type UserRole = 'STUDENT' | 'REVIEWER' | 'ADMIN';
export type NoteStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  studentId: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicNote {
  id: string;
  uploaderId: string;
  uploaderName: string;
  uploaderStudentId: string;
  title: string;
  description: string;
  course: string;
  semester: string;
  subject: string;
  unit: string;
  originalFileName: string;
  fileSize: number;
  fileSha256: string;
  status: NoteStatus;
  rejectionReason: string | null;
  downloadCount: number;
  bookmarkCount: number;
  isBookmarked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DownloadHistoryRecord {
  downloadId: string;
  noteId: string;
  title: string;
  subject: string;
  course: string;
  semester: string;
  unit: string;
  downloadedAt: string;
}

export interface ReportRecord {
  id: string;
  userId: string;
  reporterName: string;
  noteId: string;
  noteTitle: string;
  reason: string;
  details: string | null;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  updatedAt: string;
}

export interface ReviewHistoryRecord {
  id: string;
  noteId: string;
  noteTitle: string;
  reviewerId: string;
  reviewerName: string;
  action: 'APPROVED' | 'REJECTED';
  rejectionReason: string | null;
  reviewedAt: string;
}

export interface PopularSubjectStat {
  subject: string;
  noteCount: number;
  downloads: number;
}

export interface PlatformStats {
  totalStudents: number;
  totalRegisteredUsers: number;
  totalUploadedNotes: number;
  totalApprovedNotes: number;
  totalPendingNotes: number;
  totalDownloads: number;
  popularSubjects: PopularSubjectStat[];
  recentApprovedNotes: AcademicNote[];
}

export interface UserLibrarySummary {
  uploads: AcademicNote[];
  pending: AcademicNote[];
  approved: AcademicNote[];
  rejected: AcademicNote[];
  bookmarks: AcademicNote[];
  downloads: DownloadHistoryRecord[];
}

export interface AiNoteAnalysis {
  available: true;
  model: string;
  summary: string;
  importantTopics: string[];
  keywords: string[];
  practiceQuestions: string[];
  revisionNotes: string[];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTimestamp(value?: string | null): string {
  if (!value) return 'Just now';
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return 'Recent';
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let resp: Response | null = null;
  let lastNetworkErr: unknown = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      resp = await fetch(path, { ...options, headers, credentials: 'include' });
      if (resp.status >= 502 && resp.status <= 504 && attempt < 2) {
        await sleep(400 * (attempt + 1));
        continue;
      }
      break;
    } catch (err) {
      lastNetworkErr = err;
      if (attempt < 2) {
        await sleep(400 * (attempt + 1));
        continue;
      }
    }
  }

  if (!resp) {
    throw new Error(
      lastNetworkErr instanceof Error
        ? lastNetworkErr.message
        : 'Unable to reach server. Please try again.'
    );
  }

  let data: unknown = null;
  const contentType = resp.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await resp.json();
  }

  if (!resp.ok) {
    const errMsg =
      (data && typeof data === 'object' && 'error' in data && typeof (data as { error?: string }).error === 'string'
        ? (data as { error: string }).error
        : null) || `Request failed with status ${resp.status}`;
    throw new Error(errMsg);
  }

  return data as T;
}

export async function fetchDashboardStats(token?: string | null): Promise<PlatformStats> {
  return apiRequest<PlatformStats>('/api/dashboard/stats', {}, token);
}

export async function fetchApprovedNotes(
  filters: {
    search?: string;
    course?: string;
    semester?: string;
    subject?: string;
    unit?: string;
    sort?: 'latest' | 'popular';
    page?: number;
    limit?: number;
  } = {},
  token?: string | null
): Promise<{
  notes: AcademicNote[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.course) params.set('course', filters.course);
  if (filters.semester) params.set('semester', filters.semester);
  if (filters.subject) params.set('subject', filters.subject);
  if (filters.unit) params.set('unit', filters.unit);
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));

  const qs = params.toString();
  return apiRequest(`/api/notes${qs ? `?${qs}` : ''}`, {}, token);
}

export async function fetchNoteById(
  noteId: string,
  token?: string | null
): Promise<AcademicNote> {
  const res = await apiRequest<{ note: AcademicNote }>(
    `/api/notes/${encodeURIComponent(noteId)}`,
    {},
    token
  );
  return res.note;
}

export interface StoredFilePayload {
  storagePath: string;
  originalFileName: string;
  fileSize: number;
  fileSha256: string;
}

async function toStablePdfFormData(
  file: File,
  extraFields?: Record<string, string>
): Promise<FormData> {
  // Read file into memory first to avoid ERR_UPLOAD_FILE_CHANGED / cloud-drive handle drops during XHR
  const buffer = await file.arrayBuffer();
  const stableBlob = new Blob([buffer], { type: file.type || 'application/pdf' });
  const formData = new FormData();
  formData.append('file', stableBlob, file.name);
  if (extraFields) {
    for (const [k, v] of Object.entries(extraFields)) {
      formData.append(k, v);
    }
  }
  return formData;
}

class TransientUploadError extends Error {
  constructor(message: string) {
    super(message);
  }
}

function sendFormViaXhr<T>(
  url: string,
  formData: FormData,
  token: string | null,
  onProgress: (pct: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.withCredentials = true;
    xhr.timeout = 120_000;
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        onProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 95)));
      }
    };

    xhr.onload = () => {
      let data: { error?: string } & Record<string, unknown> = {};
      try {
        data = JSON.parse(xhr.responseText) as { error?: string } & Record<string, unknown>;
      } catch {
        // ignore JSON parse error (e.g. HTML 502/503 warmup page)
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve(data as T);
        return;
      }

      if (xhr.status === 0 || (xhr.status >= 502 && xhr.status <= 504)) {
        reject(new TransientUploadError(`Temporary gateway status ${xhr.status}`));
        return;
      }

      if (xhr.status === 413) {
        reject(new Error('File exceeds the server upload size limit.'));
        return;
      }

      reject(new Error(data.error || `Upload failed with status ${xhr.status}.`));
    };

    xhr.onerror = () => reject(new TransientUploadError('Connection interrupted during upload.'));
    xhr.ontimeout = () => reject(new TransientUploadError('Upload request timed out.'));
    xhr.send(formData);
  });
}

async function sendFormWithFallback<T>(
  url: string,
  file: File,
  token: string | null,
  onProgress: (pct: number) => void,
  extraFields?: Record<string, string>
): Promise<T> {
  const formData = await toStablePdfFormData(file, extraFields);

  try {
    return await sendFormViaXhr<T>(url, formData, token, onProgress);
  } catch (err) {
    if (!(err instanceof TransientUploadError)) {
      throw err;
    }
  }

  // Fallback / retry via fetch API (bypasses XHR HTTP/2 upload quirks & handles server warmup)
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    await sleep(500 * (attempt + 1));
    try {
      const retryForm = await toStablePdfFormData(file, extraFields);
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      onProgress(70);
      const resp = await fetch(url, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: retryForm,
      });

      let data: { error?: string } & Record<string, unknown> = {};
      const ct = resp.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        data = (await resp.json()) as { error?: string } & Record<string, unknown>;
      }

      if (resp.ok) {
        onProgress(100);
        return data as T;
      }

      if (resp.status >= 502 && resp.status <= 504 && attempt === 0) {
        continue;
      }

      if (resp.status === 413) {
        throw new Error('File exceeds the server upload size limit.');
      }

      throw new Error(data.error || `Upload failed with status ${resp.status}.`);
    } catch (fetchErr) {
      lastError = fetchErr;
      if (!(fetchErr instanceof TypeError)) {
        throw fetchErr;
      }
    }
  }

  throw new Error(
    lastError instanceof Error
      ? `Upload connection was reset (${lastError.message}). Please try again.`
      : 'Upload connection was interrupted. Please try again.'
  );
}

export async function uploadPdfOnlyWithProgress(
  file: File,
  token: string | null,
  onProgress: (pct: number) => void
): Promise<StoredFilePayload> {
  const data = await sendFormWithFallback<Partial<StoredFilePayload>>(
    '/api/notes/upload',
    file,
    token,
    onProgress
  );

  if (!data.storagePath || !data.fileSha256) {
    throw new Error('Server did not return stored file metadata.');
  }

  return {
    storagePath: data.storagePath,
    originalFileName: data.originalFileName || file.name,
    fileSize: data.fileSize || file.size,
    fileSha256: data.fileSha256,
  };
}

export async function createNoteRecordApi(
  payload: StoredFilePayload & {
    title: string;
    course: string;
    semester: string;
    subject: string;
    unit: string;
    description: string;
  },
  token?: string | null
): Promise<{ message: string; note: AcademicNote }> {
  return apiRequest<{ message: string; note: AcademicNote }>(
    '/api/notes',
    {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        title: payload.title.trim(),
        course: payload.course.trim(),
        semester: payload.semester.trim(),
        subject: payload.subject.trim(),
        unit: payload.unit.trim(),
        description: payload.description.trim(),
      }),
    },
    token
  );
}

export async function uploadNoteWithProgress(
  file: File,
  metadata: {
    title: string;
    course: string;
    semester: string;
    subject: string;
    unit: string;
    description: string;
  },
  token: string | null,
  onProgress: (pct: number) => void
): Promise<{ message: string; note: AcademicNote }> {
  const data = await sendFormWithFallback<{ message?: string; note?: AcademicNote }>(
    '/api/notes/upload',
    file,
    token,
    onProgress,
    {
      title: metadata.title.trim(),
      course: metadata.course.trim(),
      semester: metadata.semester.trim(),
      subject: metadata.subject.trim(),
      unit: metadata.unit.trim(),
      description: metadata.description.trim(),
    }
  );

  if (!data.note) {
    throw new Error('PDF upload completed, but note record was missing.');
  }

  return {
    message: data.message || 'Your notes have been submitted successfully and are waiting for review.',
    note: data.note,
  };
}

export async function deleteOwnNote(noteId: string, token?: string | null): Promise<void> {
  await apiRequest<{ message: string }>(
    `/api/notes/${encodeURIComponent(noteId)}`,
    { method: 'DELETE' },
    token
  );
}

export async function addBookmarkApi(
  noteId: string,
  token?: string | null
): Promise<{ bookmarked: true; bookmarkCount: number }> {
  return apiRequest(
    `/api/bookmarks/${encodeURIComponent(noteId)}`,
    { method: 'POST' },
    token
  );
}

export async function removeBookmarkApi(
  noteId: string,
  token?: string | null
): Promise<{ bookmarked: false; bookmarkCount: number }> {
  return apiRequest(
    `/api/bookmarks/${encodeURIComponent(noteId)}`,
    { method: 'DELETE' },
    token
  );
}

export async function fetchMyBookmarks(token?: string | null): Promise<AcademicNote[]> {
  const res = await apiRequest<{ bookmarks: AcademicNote[] }>('/api/bookmarks', {}, token);
  return res.bookmarks;
}

export async function fetchMyLibrary(token?: string | null): Promise<UserLibrarySummary> {
  return apiRequest<UserLibrarySummary>('/api/library', {}, token);
}

export async function fetchAuthorizedPdfBlob(
  noteId: string,
  mode: 'preview' | 'download',
  token?: string | null
): Promise<Blob> {
  const url = `/api/notes/${encodeURIComponent(noteId)}/${mode}`;
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const resp = await fetch(url, { headers, credentials: 'include' });
  if (!resp.ok) {
    let errMsg = 'Unable to load PDF document.';
    try {
      const payload = (await resp.json()) as { error?: string };
      if (payload.error) errMsg = payload.error;
    } catch {
      // ignore json parse failure
    }
    throw new Error(errMsg);
  }
  return await resp.blob();
}

export async function submitNoteReport(
  noteId: string,
  reason: string,
  details: string,
  token?: string | null
): Promise<ReportRecord> {
  const res = await apiRequest<{ report: ReportRecord }>(
    `/api/reports/${encodeURIComponent(noteId)}`,
    {
      method: 'POST',
      body: JSON.stringify({ reason, details }),
    },
    token
  );
  return res.report;
}

export async function fetchPendingNotesForReview(token?: string | null): Promise<AcademicNote[]> {
  const res = await apiRequest<{ notes: AcademicNote[] }>('/api/reviews/pending', {}, token);
  return res.notes;
}

export async function fetchReviewHistory(token?: string | null): Promise<ReviewHistoryRecord[]> {
  const res = await apiRequest<{ reviews: ReviewHistoryRecord[] }>(
    '/api/reviews/history',
    {},
    token
  );
  return res.reviews;
}

export async function approveNoteDecision(noteId: string, token?: string | null): Promise<void> {
  await apiRequest(
    `/api/reviews/${encodeURIComponent(noteId)}/approve`,
    { method: 'POST' },
    token
  );
}

export async function rejectNoteDecision(
  noteId: string,
  rejectionReason: string,
  token?: string | null
): Promise<void> {
  await apiRequest(
    `/api/reviews/${encodeURIComponent(noteId)}/reject`,
    {
      method: 'POST',
      body: JSON.stringify({ rejectionReason }),
    },
    token
  );
}

export async function fetchReportsForReview(token?: string | null): Promise<ReportRecord[]> {
  const res = await apiRequest<{ reports: ReportRecord[] }>('/api/reports', {}, token);
  return res.reports;
}

export async function updateReportStatusApi(
  reportId: string,
  status: 'RESOLVED' | 'DISMISSED',
  token?: string | null
): Promise<ReportRecord> {
  const res = await apiRequest<{ report: ReportRecord }>(
    `/api/reports/${encodeURIComponent(reportId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
    token
  );
  return res.report;
}

export async function fetchAllUsersForAdmin(token?: string | null): Promise<UserProfile[]> {
  const res = await apiRequest<{ users: UserProfile[] }>('/api/auth/users', {}, token);
  return res.users;
}

export async function updateUserRoleApi(
  targetUserId: string,
  role: UserRole,
  token?: string | null
): Promise<UserProfile> {
  const res = await apiRequest<{ user: UserProfile }>(
    `/api/auth/users/${encodeURIComponent(targetUserId)}/role`,
    {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    },
    token
  );
  return res.user;
}

export async function updateMyProfileApi(
  fullName: string,
  studentId: string,
  token?: string | null
): Promise<UserProfile> {
  const res = await apiRequest<{ user: UserProfile }>(
    '/api/auth/me',
    {
      method: 'PATCH',
      body: JSON.stringify({ fullName, studentId }),
    },
    token
  );
  return res.user;
}

export async function analyzeNoteWithAiApi(
  noteId: string,
  token?: string | null
): Promise<AiNoteAnalysis> {
  const res = await apiRequest<{ analysis: AiNoteAnalysis }>(
    '/api/ai/analyze',
    {
      method: 'POST',
      body: JSON.stringify({ noteId }),
    },
    token
  );
  return res.analysis;
}
