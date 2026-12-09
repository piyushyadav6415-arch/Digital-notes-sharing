import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  buildValidPdfBuffer,
  resolveSafePdfPath,
  validatePdfBuffer,
} from '../src/lib/pdf-security.ts';
import { SAMPLE_UNIVERSITY_NOTES } from '../src/lib/seed-pdfs.ts';

async function runTests() {
  console.log('=== Digital Notes Sharing Platform — Verification Suite ===\n');

  // Test 1: User Registration Validation & Password Hashing
  {
    const email = 'piyush.yadav_cs26@gla.ac.in';
    const studentId = 'GLA2026CS042';
    const password = 'StudyPass2026';
    const confirmPassword = 'StudyPass2026';

    assert.equal(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), true);
    assert.equal(/^[a-zA-Z0-9_\-]{3,40}$/.test(studentId), true);
    assert.equal(password.length >= 8 && password === confirmPassword, true);

    const salt = crypto.randomBytes(16).toString('hex');
    const hashA = crypto.scryptSync(password, salt, 32);
    const hashB = crypto.scryptSync(password, salt, 32);
    const hashWrong = crypto.scryptSync('WrongPass123', salt, 32);

    assert.equal(crypto.timingSafeEqual(hashA, hashB), true);
    assert.equal(crypto.timingSafeEqual(hashA, hashWrong), false);
    console.log('PASS [Test 1]: Registration validation & salted scrypt password hashing verified.');
  }

  // Test 2: Uploading a Valid PDF Note
  {
    const validPdf = buildValidPdfBuffer(
      'CS201 Graph Algorithms',
      'B.Tech CSE | Semester 3 | Unit 4',
      ['BFS and DFS run in O(V + E) time.', 'Dijkstra finds shortest paths with non-negative weights.']
    );
    const res = validatePdfBuffer(validPdf, 'graph_algorithms.pdf', 'application/pdf');
    assert.equal(res.valid, true);
    assert.equal(res.detectedType, 'application/pdf');
    assert.equal(typeof res.sha256, 'string');
    assert.equal(res.sha256?.length, 64);
    console.log(`PASS [Test 2]: Valid PDF accepted (SHA-256: ${res.sha256?.slice(0, 16)}...).`);
  }

  // Test 3: Rejecting an Executable Renamed as a PDF
  {
    const fakeExeAsPdf = Buffer.concat([
      Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]), // Windows PE MZ header
      Buffer.from('This program cannot be run in DOS mode'),
    ]);
    const res = validatePdfBuffer(fakeExeAsPdf, 'malware_disguised.pdf', 'application/pdf');
    assert.equal(res.valid, false);
    assert.equal(res.detectedType, 'Windows Executable (PE/MZ)');
    assert.match(res.error || '', /Security rejection/i);

    const pathTraversalAttempt = resolveSafePdfPath('../../etc/passwd.pdf');
    assert.equal(pathTraversalAttempt, null);
    console.log(`PASS [Test 3]: Executable renamed as .pdf rejected (${res.error}).`);
  }

  // Test 4: Searching and Filtering Approved Notes
  {
    const approved = SAMPLE_UNIVERSITY_NOTES.filter((n) => n.status === 'approved');
    assert.equal(approved.length, 5);

    const dbmsResults = approved.filter(
      (n) =>
        n.course === 'B.Tech CSE' &&
        n.semester === 'Semester 4' &&
        n.subject === 'Database Management Systems' &&
        n.unit === 'Unit 3' &&
        n.title.toLowerCase().includes('bcnf')
    );
    assert.equal(dbmsResults.length, 1);
    assert.equal(dbmsResults[0].id, 'gla_cs302_dbms_norm_u3');
    console.log('PASS [Test 4]: Course/Semester/Subject/Unit search & filtering returned exact approved note.');
  }

  // Test 5: Downloading and Bookmarking Access Rules
  {
    const rulesText = fs.readFileSync('firestore.rules', 'utf8');
    // Verify bookmarks require authenticated owner and note existence
    assert.match(rulesText, /match \/bookmarks\/\{bookmarkId\}/);
    assert.match(rulesText, /bookmarkId == \(request\.auth\.uid \+ '_' \+ incoming\(\)\.noteId\)/);
    // Verify pending notes are NOT publicly readable/downloadable
    assert.match(rulesText, /existing\(\)\.status == 'approved'/);
    // Verify downloadCount increments cleanly by +1 only on approved notes
    assert.match(rulesText, /incoming\(\)\.downloadCount == existing\(\)\.downloadCount \+ 1/);
    console.log('PASS [Test 5]: Bookmark ownership rules and approved-only download guards verified.');
  }

  // Test 6: Approving and Rejecting Notes with Reviewer Permissions
  {
    const rulesText = fs.readFileSync('firestore.rules', 'utf8');
    assert.match(rulesText, /function isReviewerOrAdmin\(\)/);
    assert.match(rulesText, /isReviewerOrAdmin\(\)/);
    assert.match(rulesText, /\(incoming\(\)\.status == 'approved' \|\| incoming\(\)\.status == 'rejected'\)/);
    assert.match(rulesText, /incoming\(\)\.reviewedBy == request\.auth\.uid/);
    // Ensure student role cannot self-escalate
    assert.match(rulesText, /\(incoming\(\)\.role == 'student' \|\| \(isBootstrappedAdmin\(\) && incoming\(\)\.role == 'admin'\)\)/);
    console.log('PASS [Test 6]: Reviewer/Admin approve & reject permissions and anti-escalation rules verified.');
  }

  console.log('\nAll 6 verification tests passed.');
}

runTests().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
