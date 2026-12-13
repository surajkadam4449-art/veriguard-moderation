# Security Specification & Threat Invariants

## 1. Data Invariants
1. A non-admin user cannot self-assign `role: "admin"` or `role: "moderator"` during profile creation or update.
2. PII (`email`) is strictly isolated in `/users/{userId}/private/info`, readable only by the owner or verified admin.
3. All `moderationCases` require verified authentication (`email_verified == true`), server timestamps (`createdAt == request.time`), and `submittedByUid == request.auth.uid` on create.
4. Standard users can only read/list their own `moderationCases`, `reportsAppeals`, and `notifications`; moderators/admins can list and resolve cases across platforms.
5. `auditLogs` are append-only: updates and deletes are strictly forbidden.
6. Every document ID matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars) and every string/array field enforces strict `.size()` bounds.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Role Escalation**: User creates `/users/{uid}` with `role: "admin"`.
2. **Ghost Field Injection**: User creates `/moderationCases/{id}` with extra field `isBypassed: true`.
3. **Spoofed Author UID**: User creates `/moderationCases/{id}` with `submittedByUid: "another_uid"`.
4. **Unverified Email Admin Spoof**: Token with `email: "semester53rd@gmail.com"` and `email_verified: false` writes `/admins/{uid}`.
5. **Cross-User PII Read**: Non-owner user reads `/users/{otherUid}/private/info`.
6. **Direct Client Status Tampering**: Non-moderator user updates `/moderationCases/{id}` to `status: "approved"`.
7. **Immutable Timestamp Forgery**: User submits `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **ID Poisoning**: Write to `/moderationCases/` with 500-character ID or invalid characters `../etc`.
9. **Oversized Payload (Denial of Wallet)**: `textContent` exceeding 5000 characters or `signals` array > 10 items.
10. **Audit Log Tampering**: Moderator attempts `update` or `delete` on `/auditLogs/{logId}`.
11. **Terminal Appeal Reopen**: Non-admin user attempts to change an `upheld` appeal back to `open`.
12. **Blanket List Scraping**: Standard user lists `/moderationCases` without `where("submittedByUid", "==", uid)`.
