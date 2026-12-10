-- BoardGames Cloudflare version — migration 0007: Friend requests + notifications.
-- Adds the two tables the request → accept friend flow needs. Both are brand
-- new tables (no existing data to migrate), so plain CREATE TABLE is enough.
--
-- friend_requests: one row per request. A request is 'pending' until the
-- recipient accepts or declines it; decided rows are kept as history.
-- The partial unique index allows at most ONE pending request per ordered
-- pair (A→B), in either direction the application checks both directions
-- before inserting. The status CHECK is the only constraint on the column.
--
-- notifications: persisted in-app notifications (no push notifications).
-- A row is written when a friend request is accepted (recipient: the
-- requester). The bell reads GET /api/notifications; a live copy is also
-- pushed over the room WebSocket when the user is connected.

-- 1. Friend requests
CREATE TABLE IF NOT EXISTS friend_requests (
  request_id TEXT PRIMARY KEY,
  requester_user_id TEXT NOT NULL,
  recipient_user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at INTEGER NOT NULL,
  decided_at INTEGER,
  FOREIGN KEY (requester_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_friend_requests_recipient
  ON friend_requests(recipient_user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_friend_requests_requester
  ON friend_requests(requester_user_id, status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_friend_requests_pending_pair
  ON friend_requests(requester_user_id, recipient_user_id) WHERE status = 'pending';

-- 2. In-app notifications
CREATE TABLE IF NOT EXISTS notifications (
  notification_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data_json TEXT NOT NULL DEFAULT '{}',
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_notifications_user
  ON notifications(user_id, is_read, created_at DESC);
