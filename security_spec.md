# Firestore Security Specification (`MyChat`)

## 1. Data Invariants
1. **Default Deny & Verified Identity**: All Firestore access is denied by default (`match /{document=**}`). Every allowed read or write requires an authenticated user with `request.auth.token.email_verified == true` (including verified email/password and Google accounts) or Apple Sign-In (`request.auth.token.firebase.sign_in_provider == 'apple.com'`).
2. **Owner-Only PII Isolation**: User profiles (`/users/{userId}` containing `email`) are strictly readable and writable only by `request.auth.uid == userId`. Collection listing on `/users` is disabled (`allow list: if false`).
3. **Master Gate & Atomicity**:
   - A `ChatSession` (`/users/{userId}/sessions/{sessionId}`) can only be created if `/users/{userId}` exists and `ownerUid == request.auth.uid == userId`.
   - A `ChatMessageRecord` (`/users/{userId}/messages/{messageId}`) can only be created if `ownerUid == request.auth.uid == userId` and `getAfter(/users/{userId}/sessions/{sessionId}).data.ownerUid == request.auth.uid` (enforcing atomic session+message batch consistency).
4. **Immutability & Append-Only Message Ledger**:
   - `createdAt`, `uid`, `email`, `ownerUid`, `sessionId`, and `startedAtIso` are immutable after creation.
   - `createdAt` and `updatedAt` must equal `request.time` on writes.
   - Chat messages and sessions cannot be physically deleted via client SDK (`allow delete: if false`), and messages cannot be mutated after creation (`allow update: if false`).
   - Deleting a chat off a user's account sets `isDeleted: true` and `deletedAtIso` on `ChatSession` (terminal state lock: once `isDeleted == true`, no client updates or new messages can target that session, while all records stay preserved in Firestore).
5. **Action-Restricted Updates & Strict Key Allowlists**:
   - User profile updates only permit language changes (`['language', 'updatedAt']`) or profile settings changes (`['displayName', 'photoUrl', 'updatedAt']`).
   - Chat session updates only permit rename (`['title', 'preview', 'updatedAt']`), message activity (`['preview', 'messageCount', 'lastMessageAtIso', 'updatedAt']`), or soft-delete (`['isDeleted', 'deletedAtIso', 'updatedAt']`).
6. **Hardened IDs & Size Bounds**: Every document ID (`userId`, `sessionId`, `messageId`) must match `^[a-zA-Z0-9_\-]+$` with length `1..128`, every string has explicit `.size()` limits, and `photoUrl` only permits empty string, `https://` (`<= 2048` chars), or `data:image/(png|jpeg|webp);base64,...` (`<= 32768` chars).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read**: `GET /users/u1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: `CREATE /users/u1` with `auth.uid == 'u1'`, `auth.token.email == 'victim@example.com'`, `auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: `GET /users/victimUid` as authenticated `attackerUid` -> `PERMISSION_DENIED`.
4. **Users Collection Scrape**: `LIST /users` as any authenticated user -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: `CREATE /users/u1/sessions/s1` including extra field `isAdmin: true` -> `PERMISSION_DENIED` (blocked by `keys().hasOnly(...)`).
6. **Owner UID Spoofing**: `CREATE /users/u1/messages/m1` with `ownerUid: 'u2'` while signed in as `u1` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: `CREATE /users/u1/sessions/bad:id.with$chars` -> `PERMISSION_DENIED` (blocked by `isValidId`).
8. **Timestamp Forgery**: `CREATE /users/u1/messages/m1` with client-backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
9. **Orphaned Message Creation**: `CREATE /users/u1/messages/m1` referencing a nonexistent `sessionId: 'missing_session'` -> `PERMISSION_DENIED` (blocked by `existsAfter` / `getAfter`).
10. **Immutable Field Tampering**: `UPDATE /users/u1/sessions/s1` attempting to change `startedAtIso` or `createdAt` -> `PERMISSION_DENIED`.
11. **Value Poisoning**: `UPDATE /users/u1/sessions/s1` with `title` exceeding `100` characters or non-string `title: true` -> `PERMISSION_DENIED` (blocked by `isValidChatSession`).
12. **Message Ledger Mutation/Deletion**: `UPDATE` or `DELETE /users/u1/messages/m1` as owner `u1` -> `PERMISSION_DENIED`.
