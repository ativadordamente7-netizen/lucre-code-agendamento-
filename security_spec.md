# Security Specification — Lucre Code (Payload-First TDD)

## 1. Data Invariants
1. **Exclusive Owner Access**: Only the verified owner account (`ativadordamente7@gmail.com` with `email_verified == true`) can read or write any document across all collections.
2. **Ownership Binding**: Every `meetings`, `notificationPreferences`, `notificationDevices`, and `notificationLogs` document belongs to `request.auth.uid` (`userId == request.auth.uid`).
3. **Immutable Identity & Creation Timestamps**: `id`, `userId`, and `createdAt` are immutable after document creation.
4. **Server Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Strict Key Allowlists & Size Bounds**: Every document checks `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and `affectedKeys().hasOnly(...)` on update, with explicit `.size()` limits on all strings.
6. **Server-Authoritative Notification Logs**: Clients cannot create or forge `notificationLogs` documents directly (writes occur solely via Firebase Admin SDK in Cloud Functions).

## 2. The "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Meeting Read/Write**: `request.auth == null` reading `/meetings/{id}` -> DENIED.
2. **Non-Owner Verified Account**: Signed in as `other@gmail.com` (`email_verified: true`) creating `/meetings/m1` -> DENIED.
3. **Email Spoofing Attack**: Signed in with `email: "ativadordamente7@gmail.com"` and `email_verified: false` -> DENIED.
4. **Identity Spoofing on Create**: Owner creates `/meetings/m1` with `userId: "someone_else_uid"` -> DENIED.
5. **Shadow / Ghost Field Injection**: Owner creates `/meetings/m1` with extra `isAdmin: true` or `ghostField: "x"` -> DENIED.
6. **Resource Poisoning via Long ID**: Owner creates `/meetings/` + 200-char ID or invalid characters (`../bad`) -> DENIED by `isValidId()`.
7. **Value Poisoning via Oversized Notes**: Owner creates `/meetings/m1` with `notes` > 2000 chars -> DENIED.
8. **Invalid Date/Time Format**: Owner creates `/meetings/m1` with `meetingDate: "26/11/2026"` or `startTime: "25:99"` -> DENIED by regex.
9. **Client Timestamp Forgery**: Owner creates `/meetings/m1` with `createdAt` != `request.time` -> DENIED.
10. **Immutable Field Tampering**: Owner updates `/meetings/m1` trying to change `createdAt` or `userId` -> DENIED.
11. **PII Blanket Read / List Scraping**: Any `list` query on `/meetings` or `/notificationDevices` without `userId == request.auth.uid` -> DENIED.
12. **Client Notification Log Forgery**: Owner attempts to write directly to `/notificationLogs/log1` -> DENIED.
