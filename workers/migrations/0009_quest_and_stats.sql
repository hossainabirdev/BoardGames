-- BoardGames Cloudflare version — migration 0009: Offline & synced match persistence for quest verification and cloud profile stats.

CREATE TABLE IF NOT EXISTS synced_matches (
  match_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  match_format TEXT NOT NULL,
  opponent_name TEXT NOT NULL,
  opponent_is_bot INTEGER NOT NULL DEFAULT 0,
  ai_difficulty TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('win', 'loss', 'draw')),
  duration_seconds INTEGER NOT NULL DEFAULT 60,
  coins_spent INTEGER NOT NULL DEFAULT 0,
  coins_earned INTEGER NOT NULL DEFAULT 0,
  ludo_captures_made INTEGER NOT NULL DEFAULT 0,
  ended_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_synced_matches_user_ended ON synced_matches(user_id, ended_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_matches_user_created ON ai_matches(user_id, ended_at DESC);
