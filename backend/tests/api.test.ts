import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedDatabase } from '../prisma/seed.ts';
import { createApp } from '../src/app.ts';
import { resetDatabaseForTests } from '../src/config/database.ts';
import { env } from '../src/config/environment.ts';
import { buildValidAcademicPdf } from '../src/utils/fileValidation.ts';

const app = createApp();
const originalUploadDir = env.UPLOAD_DIRECTORY;
const originalAiKey = env.AI_API_KEY;
let testUploadDir = '';

async function loginAs(email: string, password = process.env.SEED_DEMO_PASSWORD || 'GlaNotes2026!') {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res;
}

describe('NoteSphere Backend API – Security, Functional & Edge-Case Suite', () => {
  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    testUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notesphere-test-uploads-'));
    env.UPLOAD_DIRECTORY = testUploadDir;
  });

  beforeEach(async () => {
    resetDatabaseForTests(':memory:');
    await seedDatabase();
  });

  afterAll(() => {
    env.UPLOAD_DIRECTORY = originalUploadDir;
    env.AI_API_KEY = originalAiKey;
    if (testUploadDir && fs.existsSync(testUploadDir)) {
      fs.rmSync(testUploadDir, { recursive: true, force: true });
    }
  });

  // TEST 1: User registration & login + Edge Cases (duplicate email, unauthorized, self-escalation, logout revocation)
  describe('TEST 1: Authentication, Registration & Token Revocation', () => {
    it('registers a new student, logs in, reads profile, and revokes token on logout', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        fullName: 'Rohan Kulkarni',
        email: 'rohan.kulkarni@gla.ac.in',
        studentId: 'GLA2026CS209',
        password: 'Password123!',
        confirmPassword: 'Password123!',
        role: 'ADMIN', // Attempt self-escalation — must be forced to STUDENT
      });

      expect(registerRes.status).toBe(201);
      expect(registerRes.body.token).toBeTruthy();
      expect(registerRes.body.user.email).toBe('rohan.kulkarni@gla.ac.in');
      expect(registerRes.body.user.role).toBe('STUDENT');

      // Duplicate email registration must return 409
      const dupRes = await request(app).post('/api/auth/register').send({
        fullName: 'Rohan Duplicate',
        email: 'rohan.kulkarni@gla.ac.in',
        studentId: 'GLA2026CS999',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      });
      expect(dupRes.status).toBe(409);

      // Login with wrong password returns 401
      const badLogin = await request(app).post('/api/auth/login').send({
        email: 'rohan.kulkarni@gla.ac.in',
        password: 'WrongPassword1',
      });
      expect(badLogin.status).toBe(401);

      // Valid login
      const loginRes = await loginAs('rohan.kulkarni@gla.ac.in', 'Password123!');
      expect(loginRes.status).toBe(200);
      const token = loginRes.body.token as string;

      // Authenticated /me succeeds
      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.user.studentId).toBe('GLA2026CS209');

      // Logout revokes token
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`);
      expect(logoutRes.status).toBe(200);

      // Reusing revoked token fails with 401
      const afterLogoutMe = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(afterLogoutMe.status).toBe(401);
    });

    it('rejects unauthenticated access and malformed JWTs on protected endpoints', async () => {
      const noAuth = await request(app).get('/api/library');
      expect(noAuth.status).toBe(401);

      const badJwt = await request(app)
        .get('/api/library')
        .set('Authorization', 'Bearer invalid.jwt.signature');
      expect(badJwt.status).toBe(401);

      const missingFirebase = await request(app).post('/api/auth/firebase').send({});
      expect(missingFirebase.status).toBe(400);

      const badFirebase = await request(app)
        .post('/api/auth/firebase')
        .send({ idToken: 'invalid-firebase-id-token' });
      expect(badFirebase.status).toBe(401);
    });
  });

  // TEST 2: Upload valid PDF + Create Note Metadata
  describe('TEST 2: Valid PDF Upload & Database Persistence', () => {
    it('uploads a valid %PDF- file, stores metadata in DB with PENDING status, and prevents tampering', async () => {
      const studentLogin = await loginAs('student@gla.ac.in');
      const token = studentLogin.body.token as string;
      const pdfBytes = buildValidAcademicPdf(
        'Compiler Design Unit 1',
        'B.Tech CSE | Semester 6',
        ['Lexical Analysis, Finite Automata, and Regular Expressions.']
      );

      const uploadRes = await request(app)
        .post('/api/notes/upload')
        .set('Authorization', `Bearer ${token}`)
        .field('title', 'Lexical Analysis & DFA Minimization Notes')
        .field('description', 'Complete unit 1 compiler design notes with NFA to DFA conversion proofs.')
        .field('course', 'B.Tech CSE')
        .field('semester', 'Semester 6')
        .field('subject', 'Compiler Design')
        .field('unit', 'Unit 1')
        .attach('file', pdfBytes, {
          filename: 'compiler_unit1.pdf',
          contentType: 'application/pdf',
        });

      expect(uploadRes.status).toBe(201);
      expect(uploadRes.body.note).toBeDefined();
      expect(uploadRes.body.note.status).toBe('PENDING');
      expect(uploadRes.body.note.originalFileName).toBe('compiler_unit1.pdf');
      expect(uploadRes.body.note.fileSha256).toHaveLength(64);
      expect(uploadRes.body.note.storagePath).toBeUndefined();
    });

    it('immediately saves a file via POST /api/notes/upload (including octet-stream + BOM) and links it via POST /api/notes using cookie auth', async () => {
      const agent = request.agent(app);
      const loginRes = await agent.post('/api/auth/login').send({
        email: 'student@gla.ac.in',
        password: process.env.SEED_DEMO_PASSWORD || 'GlaNotes2026!',
      });
      expect(loginRes.status).toBe(200);
      expect(loginRes.headers['set-cookie']).toBeDefined();

      const rawPdf = buildValidAcademicPdf(
        'Operating Systems Unit 2',
        'B.Tech CSE | Semester 4',
        ['Deadlocks, Banker Algorithm, and CPU Scheduling.']
      );
      const pdfWithBomAndWhitespace = Buffer.concat([
        Buffer.from([0xef, 0xbb, 0xbf, 0x20, 0x0a]),
        rawPdf,
      ]);

      // Step 1: Immediate file-only upload using browser cookie and application/octet-stream MIME
      const fileOnlyRes = await agent
        .post('/api/notes/upload')
        .attach('file', pdfWithBomAndWhitespace, {
          filename: 'os_u2.pdf',
          contentType: 'application/octet-stream',
        });

      expect(fileOnlyRes.status).toBe(201);
      expect(fileOnlyRes.body.storagePath).toMatch(/\.pdf$/);
      expect(fileOnlyRes.body.fileSha256).toHaveLength(64);
      const savedDiskPath = path.join(testUploadDir, fileOnlyRes.body.storagePath as string);
      expect(fs.existsSync(savedDiskPath)).toBe(true);

      // Step 2: Link saved file to note metadata via POST /api/notes
      const createRes = await agent.post('/api/notes').send({
        title: 'OS Deadlocks & Scheduling Notes',
        description: 'Complete handwritten summary for Operating Systems Unit 2.',
        course: 'B.Tech CSE',
        semester: 'Semester 4',
        subject: 'Operating Systems',
        unit: 'Unit 2',
        storagePath: fileOnlyRes.body.storagePath,
        originalFileName: fileOnlyRes.body.originalFileName,
        fileSize: fileOnlyRes.body.fileSize,
        fileSha256: fileOnlyRes.body.fileSha256,
      });

      expect(createRes.status).toBe(201);
      expect(createRes.body.note.status).toBe('PENDING');
      const createdId = createRes.body.note.id as string;

      // Uploader can immediately preview their pending saved PDF via HttpOnly cookie
      const previewRes = await agent.get(`/api/notes/${createdId}/preview`);
      expect(previewRes.status).toBe(200);
      expect(previewRes.headers['content-type']).toContain('application/pdf');
    });
  });

  // TEST 3: Reject non-PDF / disguised .exe / empty / oversized files
  describe('TEST 3: Malicious & Invalid File Rejection', () => {
    it('rejects a Windows .exe (MZ magic bytes) disguised with .pdf extension and application/pdf MIME', async () => {
      const studentLogin = await loginAs('student@gla.ac.in');
      const token = studentLogin.body.token as string;
      const fakeExe = Buffer.concat([Buffer.from([0x4d, 0x5a, 0x90, 0x00]), Buffer.from('MZ executable payload')]);

      const res = await request(app)
        .post('/api/notes/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', fakeExe, {
          filename: 'malware_disguised.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/executable|MZ|Security rejection/i);
    });

    it('rejects ZIP archives disguised as PDFs, non-PDF MIME types, and empty files', async () => {
      const studentLogin = await loginAs('student@gla.ac.in');
      const token = studentLogin.body.token as string;

      const zipDisguised = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
      const zipRes = await request(app)
        .post('/api/notes/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', zipDisguised, {
          filename: 'archive.pdf',
          contentType: 'application/pdf',
        });
      expect(zipRes.status).toBe(400);

      const textRes = await request(app)
        .post('/api/notes/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', Buffer.from('hello world'), {
          filename: 'notes.txt',
          contentType: 'text/plain',
        });
      expect(textRes.status).toBe(400);

      const emptyRes = await request(app)
        .post('/api/notes/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', Buffer.alloc(0), {
          filename: 'empty.pdf',
          contentType: 'application/pdf',
        });
      expect(emptyRes.status).toBe(400);
    });
  });

  // TEST 4: Search and Filter Notes
  describe('TEST 4: Search, Filter & Sort Approved Notes', () => {
    it('returns only approved notes matching search text, course, semester, and unit filters', async () => {
      const allRes = await request(app).get('/api/notes');
      expect(allRes.status).toBe(200);
      expect(allRes.body.notes.length).toBe(5); // 5 approved seed notes; 1 pending BBA note hidden
      expect(allRes.body.notes.every((n: { status: string }) => n.status === 'APPROVED')).toBe(true);

      const searchRes = await request(app).get('/api/notes?search=Normalization&course=B.Tech+CSE&semester=Semester+4&unit=Unit+3');
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.notes.length).toBe(1);
      expect(searchRes.body.notes[0].id).toBe('note_cs302_dbms_norm_u3');

      const popularRes = await request(app).get('/api/notes?sort=popular');
      expect(popularRes.status).toBe(200);
      expect(popularRes.body.notes[0].downloadCount).toBeGreaterThanOrEqual(
        popularRes.body.notes[1].downloadCount
      );
    });
  });

  // TEST 5: Bookmark, Download, Pending-Download Block & Library Tracking
  describe('TEST 5: Bookmarks, Download Tracking & Unapproved Access Block', () => {
    it('bookmarks a note, blocks duplicate bookmarks (409), downloads approved PDF, and updates history', async () => {
      const studentLogin = await loginAs('student@gla.ac.in');
      const token = studentLogin.body.token as string;
      const targetNoteId = 'note_cs201_trees_u3';

      const bmRes = await request(app)
        .post(`/api/bookmarks/${targetNoteId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(bmRes.status).toBe(201);

      const dupBmRes = await request(app)
        .post(`/api/bookmarks/${targetNoteId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(dupBmRes.status).toBe(409);

      const beforeDetails = await request(app).get(`/api/notes/${targetNoteId}`);
      const initialDownloads = beforeDetails.body.note.downloadCount as number;

      const dlRes = await request(app)
        .get(`/api/notes/${targetNoteId}/download`)
        .set('Authorization', `Bearer ${token}`);
      expect(dlRes.status).toBe(200);
      expect(dlRes.headers['content-type']).toContain('application/pdf');
      expect(dlRes.headers['content-disposition']).toContain('attachment');

      const afterDetails = await request(app).get(`/api/notes/${targetNoteId}`);
      expect(afterDetails.body.note.downloadCount).toBe(initialDownloads + 1);

      const libRes = await request(app)
        .get('/api/library')
        .set('Authorization', `Bearer ${token}`);
      expect(libRes.status).toBe(200);
      expect(libRes.body.bookmarks.some((b: { id: string }) => b.id === targetNoteId)).toBe(true);
      expect(libRes.body.downloads.some((d: { noteId: string }) => d.noteId === targetNoteId)).toBe(true);

      const delBm = await request(app)
        .delete(`/api/bookmarks/${targetNoteId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(delBm.status).toBe(200);
    });

    it('forbids public download of PENDING notes and returns 404 for unknown note IDs', async () => {
      const pendingDl = await request(app).get('/api/notes/note_bba201_fin_ratios_u2/download');
      expect(pendingDl.status).toBe(403);

      const missingNote = await request(app).get('/api/notes/note_does_not_exist');
      expect(missingNote.status).toBe(404);
    });
  });

  // TEST 6: Reviewer Approval / Rejection, RBAC Enforcement, Reporting, Dashboard & AI Availability
  describe('TEST 6: Reviewer Workflow, RBAC, Reports, Dashboard & AI 503 Check', () => {
    it('blocks students from review actions (403) and lets reviewer approve & reject notes', async () => {
      const studentLogin = await loginAs('student@gla.ac.in');
      const studentToken = studentLogin.body.token as string;
      const reviewerLogin = await loginAs('reviewer@gla.ac.in');
      const reviewerToken = reviewerLogin.body.token as string;

      // Student cannot access review queue or approve
      const studentPending = await request(app)
        .get('/api/reviews/pending')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(studentPending.status).toBe(403);

      const studentApprove = await request(app)
        .post('/api/reviews/note_bba201_fin_ratios_u2/approve')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(studentApprove.status).toBe(403);

      // Reviewer fetches pending notes and approves seeded BBA note
      const revPending = await request(app)
        .get('/api/reviews/pending')
        .set('Authorization', `Bearer ${reviewerToken}`);
      expect(revPending.status).toBe(200);
      expect(revPending.body.notes.some((n: { id: string }) => n.id === 'note_bba201_fin_ratios_u2')).toBe(true);

      const approveRes = await request(app)
        .post('/api/reviews/note_bba201_fin_ratios_u2/approve')
        .set('Authorization', `Bearer ${reviewerToken}`);
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.status).toBe('APPROVED');

      // Re-reviewing an already approved note returns 409
      const duplicateApprove = await request(app)
        .post('/api/reviews/note_bba201_fin_ratios_u2/approve')
        .set('Authorization', `Bearer ${reviewerToken}`);
      expect(duplicateApprove.status).toBe(409);

      // Upload another note and reject it with a mandatory reason
      const pdfBytes = buildValidAcademicPdf('Low Quality Note', 'Test', ['Short test line']);
      const uploadRes = await request(app)
        .post('/api/notes/upload')
        .set('Authorization', `Bearer ${studentToken}`)
        .field('title', 'Incomplete Draft Note For Review')
        .field('description', 'This note is missing diagrams and unit references for testing rejection.')
        .field('course', 'B.Tech CSE')
        .field('semester', 'Semester 2')
        .field('subject', 'Engineering Physics')
        .field('unit', 'Unit 1')
        .attach('file', pdfBytes, { filename: 'draft.pdf', contentType: 'application/pdf' });

      const draftId = uploadRes.body.note.id as string;
      const rejectRes = await request(app)
        .post(`/api/reviews/${draftId}/reject`)
        .set('Authorization', `Bearer ${reviewerToken}`)
        .send({ rejectionReason: 'Missing core unit derivations and syllabus references.' });

      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.status).toBe('REJECTED');
      expect(rejectRes.body.rejectionReason).toContain('Missing core unit derivations');
    });

    it('handles reports, admin status updates, dashboard stats, and explicit 503 when AI_API_KEY is absent', async () => {
      const studentLogin = await loginAs('student@gla.ac.in');
      const adminLogin = await loginAs('piyush.yadav_cs26@gla.ac.in');
      const studentToken = studentLogin.body.token as string;
      const adminToken = adminLogin.body.token as string;

      const reportRes = await request(app)
        .post('/api/reports/note_cs201_trees_u3')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ reason: 'Outdated Syllabus', details: 'Page 2 example uses legacy rotation notation.' });
      expect(reportRes.status).toBe(201);
      const reportId = reportRes.body.report.id as string;

      const adminReports = await request(app)
        .get('/api/reports')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminReports.status).toBe(200);
      expect(adminReports.body.reports.length).toBeGreaterThanOrEqual(1);

      const resolveRes = await request(app)
        .patch(`/api/reports/${reportId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'RESOLVED' });
      expect(resolveRes.status).toBe(200);
      expect(resolveRes.body.report.status).toBe('RESOLVED');

      const statsRes = await request(app).get('/api/dashboard/stats');
      expect(statsRes.status).toBe(200);
      expect(statsRes.body.totalApprovedNotes).toBeGreaterThanOrEqual(5);
      expect(statsRes.body.totalRegisteredUsers).toBeGreaterThanOrEqual(3);

      // AI unavailable when API key is unset
      env.AI_API_KEY = '';
      const aiRes = await request(app)
        .post('/api/ai/analyze')
        .send({ noteId: 'note_cs201_trees_u3' });
      expect(aiRes.status).toBe(503);
      expect(aiRes.body.error).toMatch(/unavailable/i);
    });
  });
});
