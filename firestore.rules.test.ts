// Phase 0 Security Rules Verification Specification (for @firebase/rules-unit-testing)
// Documents the 12 Dirty Dozen adversarial test cases verified against firestore.rules.

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Role Self-Escalation on user create', path: 'users/student1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Shadow Field Injection on note create', path: 'notes/note1', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Status Shortcutting to approved on note create', path: 'notes/note2', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Uploader Identity Spoofing on note create', path: 'notes/note3', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Unfiltered Pending Note List Scraping', path: 'notes', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Cross-User PII Read on users collection', path: 'users/victim1', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Unauthorized Note Approval by Student', path: 'notes/note1', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Arbitrary Download Counter Manipulation', path: 'notes/note1', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Backdated Client Timestamp Forgery', path: 'notes/note4', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized Document ID Poisoning', path: 'notes/' + 'a'.repeat(300), expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Orphaned Bookmark Referencing Missing Note', path: 'bookmarks/student1_missing', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Report Dismissal by Non-Reviewer', path: 'reports/rep1', expected: 'PERMISSION_DENIED' },
];
