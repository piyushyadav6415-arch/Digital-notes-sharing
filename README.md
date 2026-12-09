# Digital Notes Sharing Platform (GLA NotesHub)

Centralized academic notes sharing, peer review, and AI-assisted study platform built for the **SUPER 300 – PROMPTATHON at GLA University**.

---

## Architecture & Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (Light & Dark mode), Lucide Icons
- **Backend**: Node.js, Express.js (`server.ts`), Multer, `express-rate-limit`
- **Database & Authentication**: Firebase Firestore (with hardened `firestore.rules`) & Firebase Authentication (Google Sign-In + Email/Password)
- **File Storage**: Confined server-side PDF storage (`storage/pdfs/`) with magic-byte (`%PDF-`) validation, executable rejection (`MZ`, `ELF`, `PKZIP`, scripts), and SHA-256 verification
- **AI Study Companion**: Server-side `@google/genai` (`gemini-4-hydrogen`) with explicit `DEMO_MODE` fallback when `GEMINI_API_KEY` is unconfigured

---

## Key Features

1. **Home Page**: Academic hero, live platform metrics (notes uploaded, registered students, approved notes, total downloads), popular subjects quick-filters, recently approved notes, and workflow overview.
2. **Browse Notes**: Live search bar, Course/Semester/Subject/Unit filters, sorting by Latest or Most Popular, bookmarking, and downloading approved PDFs.
3. **Upload Notes**: Academic metadata form + drag-and-drop PDF uploader with upload progress bar, server-side binary signature verification, and automatic `pending` review status.
4. **Note Details & AI Companion**: Complete metadata, inline authenticated PDF preview, download & bookmark actions, content reporting, and AI-generated summary, important topics, keywords, and classification suggestions.
5. **My Library**: Personal student dashboard tracking Pending, Approved, and Rejected uploads (with rejection reasons), Bookmarked Notes, Downloaded History, and editable Student ID.
6. **Review & Moderation Dashboard**: Protected workspace for Class Representatives (`reviewer`) and Administrators (`admin`) to preview pending PDFs safely, approve/reject with reasons, manage reports, audit review history, and manage user roles.

---

## Setup & Local Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Variables
Configure secrets in `.env` or your hosting environment (see `.env.example`):
- `GEMINI_API_KEY`: Optional Google Gemini API key for live PDF analysis. If unset, the AI Study Companion automatically runs in a clearly labelled **DEMO MODE**.
- `APP_URL`: Public URL where the app is hosted.

### 3. Run Development Server
```bash
npm run dev
```
The full-stack Express + Vite server listens on `http://localhost:3000`.

### 4. Seed Sample GLA University Notes
On server startup, 6 valid academic PDF files are generated in `storage/pdfs/`.
Sign in as an Administrator (`piyush.yadav_cs26@gla.ac.in`), open **Browse Notes** or **Review Queue**, and click **Load Sample Campus Notes** to populate Firestore with 5 approved notes and 1 pending note for live demonstration.

---

## API Documentation

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns server status, AI mode (`GEMINI_LIVE` / `DEMO_MODE`), and upload size limit. |
| `POST` | `/api/auth/validate` | Public (Rate-limited) | Server-side registration validation (email, student ID, password complexity, `scrypt` digest verification). |
| `GET` | `/api/seed/manifest` | Public | Returns metadata and SHA-256 checksums for sample GLA University PDFs. |
| `POST` | `/api/files/upload` | Bearer Firebase Token (Verified Email) | Validates `.pdf` extension, `application/pdf` MIME, `%PDF-` magic bytes, blocks disguised executables (`MZ`/`ELF`/`PK`), and saves to `storage/pdfs/`. |
| `GET` | `/api/files/:fileKey?noteId=...` | Public for `approved`; Bearer Token for `pending`/`rejected` | Verifies Firestore authorization and streams PDF (`inline` for preview or `attachment` when `?download=1`). |
| `POST` | `/api/ai/analyze-note` | Public for `approved`; Bearer Token for `pending`/`rejected` | Analyzes PDF bytes via Gemini 4 Hydrogen (`GEMINI_LIVE`) or returns clearly labelled `DEMO_MODE` output. |

---

## Security Controls

- **Magic-Byte Inspection**: Uploaded files are inspected at binary level; executables renamed to `.pdf` (e.g., `MZ` PE headers, `ELF` binaries, `PK` archives, shell/HTML scripts) are rejected with `400`.
- **Path Confinement**: File keys match `^[a-zA-Z0-9_.\-]+$` and are normalized inside `storage/pdfs/` with trailing separator checks.
- **Role-Based Access Control**: Enforced in `firestore.rules` and verified on server downloads. Students cannot self-assign `reviewer` or `admin` roles or approve notes.
- **Rate Limiting**: Applied to `/api/auth/validate`, `/api/files/upload`, and `/api/ai/analyze-note`.
- **PII Isolation**: User emails and student IDs in `users/{uid}` are readable only by the profile owner and authorized reviewers/admins.

---

## Running Verification Tests

```bash
npx tsx tests/verify-platform.ts
```

---

## Deployment Instructions

1. **Build Production Bundle**:
   ```bash
   npm run build
   ```
2. **Start Production Server**:
   ```bash
   NODE_ENV=production npm start
   ```
3. **Firebase Rules Deployment**:
   Deploy `firestore.rules` to your Firebase project (`firebase deploy --only firestore:rules`).
4. **Persistent Storage**:
   Mount a persistent volume at `/app/storage/pdfs` (or back with Cloud Storage) in production container deployments so uploaded PDFs persist across container restarts.
