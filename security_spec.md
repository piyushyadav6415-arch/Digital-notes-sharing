# Security Specification — Digital Notes Sharing Platform

## 1. Data Invariants
1. **Identity Integrity**: A `users/{uid}` document can only be created by the authenticated user matching `uid`, and its initial `role` must be `student` (unless the verified bootstrapped admin email is claiming `admin`).
2. **No Self-Privilege Escalation**: Regular users cannot modify their own `role` field. Only an authenticated administrator can update user roles.
3. **Approval Gate**: Newly uploaded `notes/{noteId}` documents MUST start with `status == "pending"`, `downloadCount == 0`, and `bookmarkCount == 0`. Only a verified `reviewer` or `admin` can transition `status` to `"approved"` or `"rejected"`.
4. **Public Read Isolation**: Unauthenticated or non-owner/non-reviewer queries to `notes` can ONLY access `status == "approved"` documents. Pending and rejected notes remain private to the uploader and reviewers/admins.
5. **PII Isolation**: `users/{uid}` contains `email` and `studentId` and is readable only by the profile owner or verified reviewers/admins.
6. **Temporal Integrity**: All `createdAt`, `updatedAt`, `reviewedAt`, and `downloadedAt` timestamps must match `request.time`.
7. **Referential Integrity**: Bookmarks, downloads, reports, and reviews must reference an existing `notes/{noteId}` document.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Role Self-Escalation**: Creating `users/attacker` with `{ role: "admin" }`. -> Expect `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Creating `notes/n1` with an extra `{ isVerified: true }` field. -> Expect `PERMISSION_DENIED`.
3. **Status Shortcutting**: Creating `notes/n1` directly with `{ status: "approved" }` as a student. -> Expect `PERMISSION_DENIED`.
4. **Identity Spoofing**: Creating `notes/n1` with `uploaderId: "victim_uid"`. -> Expect `PERMISSION_DENIED`.
5. **Pending Note Scraping**: Running a `list` query on `notes` without `where('status', '==', 'approved')` as a student. -> Expect `PERMISSION_DENIED`.
6. **PII Blanket Read**: Reading `users/other_uid` as a regular student. -> Expect `PERMISSION_DENIED`.
7. **Unauthorized Approval**: Updating `notes/n1` `{ status: "approved" }` as a regular student. -> Expect `PERMISSION_DENIED`.
8. **Counter Tampering**: Updating `notes/n1` `{ downloadCount: 99999 }`. -> Expect `PERMISSION_DENIED`.
9. **Immutable Timestamp Forgery**: Creating a note with backdated `createdAt`. -> Expect `PERMISSION_DENIED`.
10. **ID Poisoning**: Creating a document with a 1,500-character or invalid-character ID. -> Expect `PERMISSION_DENIED`.
11. **Orphaned Bookmark**: Creating a bookmark pointing to a nonexistent `noteId`. -> Expect `PERMISSION_DENIED`.
12. **Report Hijacking**: Updating `reports/r1` `{ status: "dismissed" }` as a regular student. -> Expect `PERMISSION_DENIED`.
