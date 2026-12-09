-- BoardGames Cloudflare version — migration 0003: session versioning.
--
-- Adds `users.session_version`, the revocation counter behind
-- "logout on all devices" and post-password-change invalidation.
-- Every session token carries the version it was issued at (`ver`);
-- verifySessionToken rejects tokens whose version no longer matches the
-- user row. Bumped by POST /api/auth/logout-all, by password change,
-- and by password reset. Default 1 = all tokens issued before this
-- migration stay valid (no forced logout on deploy).

ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1;
