# NoteSphere – Digital Notes Sharing Platform Backend

Modular Express + TypeScript backend implementing authentication, role-based access control, magic-byte PDF verification, full-text search & academic taxonomy filtering, bookmarks, personal library history, peer review workflows, abuse reporting, analytics, and optional Gemini PDF study analysis.

## Architecture Overview

- **`backend/src/config/`**: Environment validation (`environment.ts`) and relational SQLite database initialization (`database.ts`) mirroring `backend/prisma/schema.prisma`.
- **`backend/src/controllers/`**: Request parsing, Zod validation, and HTTP response mapping across 8 domain controllers.
- **`backend/src/services/`**: Business logic, parameterized SQL queries, atomic transactions, and secure file I/O.
- **`backend/src/middleware/`**: JWT verification + token revocation checks (`authMiddleware.ts`), RBAC guards (`roleMiddleware.ts`), Multer in-memory upload guard (`uploadMiddleware.ts`), and centralized Zod/AppError formatting (`errorMiddleware.ts`).
- **`backend/src/validators/` & `backend/src/utils/`**: Strict Zod schemas, `bcryptjs` password hashing, JWT utilities, and `%PDF-` / executable rejection inspection (`fileValidation.ts`).
- **`backend/prisma/`**: PostgreSQL Prisma schema (`schema.prisma`), SQL migration (`migrations/0001_init/migration.sql`), and idempotent seeder (`seed.ts`).

> **Runtime Database Note**: Because no external PostgreSQL daemon is installed inside this preview container, runtime persistence executes through Node 22's built-in `node:sqlite` (`DatabaseSync`) with `PRAGMA foreign_keys = ON`, matching every table, unique index, foreign key cascade, and enum constraint defined in `backend/prisma/schema.prisma`.

## Demo Seed Accounts

Password for seeded accounts (`SEED_DEMO_PASSWORD` or default `GlaNotes2026!`):
- **Administrator (`ADMIN`)**: `piyush.yadav_cs26@gla.ac.in`
- **Class Representative / Reviewer (`REVIEWER`)**: `reviewer@gla.ac.in`
- **Student Contributor (`STUDENT`)**: `student@gla.ac.in`

## API Endpoints

- `GET /api/health`
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me`, `GET /api/auth/users` (Admin), `PATCH /api/auth/users/:id/role` (Admin)
- **Notes**: `GET /api/notes`, `GET /api/notes/:id`, `POST /api/notes`, `POST /api/notes/upload`, `PUT /api/notes/:id`, `DELETE /api/notes/:id`, `GET /api/notes/:id/download`, `GET /api/notes/:id/preview`
- **Bookmarks**: `GET /api/bookmarks`, `POST /api/bookmarks/:noteId`, `DELETE /api/bookmarks/:noteId`
- **Library**: `GET /api/library`, `GET /api/library/uploads`, `GET /api/library/bookmarks`, `GET /api/library/downloads`
- **Reviews (`REVIEWER` / `ADMIN`)**: `GET /api/reviews/pending`, `GET /api/reviews/history`, `POST /api/reviews/:noteId/approve`, `POST /api/reviews/:noteId/reject`
- **Reports**: `POST /api/reports/:noteId`, `GET /api/reports`, `PATCH /api/reports/:id/status`
- **Dashboard & AI**: `GET /api/dashboard/stats`, `POST /api/ai/analyze`

## Testing

Run the automated Vitest + Supertest suite:
```bash
npm test
```
