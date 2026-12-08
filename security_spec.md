# BoardVerse Firestore Security Specification (Phase 0)

## Data Invariants
1. **Owner-Isolated PII (`users/{userId}`)**: Email addresses and settings belong strictly to `request.auth.uid == userId` with `request.auth.token.email_verified == true`. No other non-admin user may read or list another user's private document.
2. **Master Gate (`users/{userId}/matches/{matchId}`)**: Every match record requires an existing parent `/users/{userId}` document whose `uid == request.auth.uid`, has `ownerId == userId`, is strictly validated for schema/bounds, and is immutable once created (`allow update: if false`).
3. **Public Standings Isolation (`leaderboard_profiles/{userId}`)**: Zero PII (no `email`, `phone`, `address`). Writes require `request.auth.uid == userId && email_verified == true`, exact key allowlists, integer non-negative counters within caps, and `request.time` timestamp integrity.
4. **Canonical Identity & Anti-Tampering**: `uid`, `ownerId`, and `createdAt` are immutable across all updates (`incoming().uid == existing().uid`, `incoming().createdAt == existing().createdAt`), and all updates enforce explicit `affectedKeys().hasOnly(...)` allowlists plus `isValid*()` validation helpers.

## "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read of private profile**: `get(/users/uidA)` with `auth = null`.
2. **Cross-user PII peek**: `get(/users/uidA)` with `auth = { uid: 'uidB', token: { email_verified: true } }`.
3. **Unverified email write**: `set(/users/uidA, validUser)` with `auth = { uid: 'uidA', token: { email_verified: false } }`.
4. **Shadow/Ghost privilege field injection**: `create(/users/uidA, { ...validUser, isAdmin: true, role: 'superadmin' })`.
5. **Client-forged timestamp**: `create(/users/uidA, { ...validUser, createdAt: Timestamp.fromMillis(1000) })`.
6. **Immutable `createdAt` or `uid` mutation on update**: `update(/users/uidA, { uid: 'uidB', createdAt: request.time })`.
7. **ID poisoning / Resource exhaustion**: `create(/users/' + 'a'.repeat(300) + ', validUser)` or `displayName` > 28 chars.
8. **Orphaned subcollection match**: `create(/users/uidA/matches/m1, validMatch)` before `/users/uidA` exists or under `ownerId: 'uidB'`.
9. **Mutating terminal match record**: `update(/users/uidA/matches/m1, { outcome: 'win' })`.
10. **PII injection into public leaderboard**: `create(/leaderboard_profiles/uidA, { ...validLb, email: 'leak@example.com' })`.
11. **Negative or inflated coin/point cheat**: `update(/leaderboard_profiles/uidA, { points: -50 })` or `{ points: 999999999 }`.
12. **Blanket private users list scraping**: `list(/users)` by non-admin user (`uidB`).
