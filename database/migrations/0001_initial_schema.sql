-- BoardGames Cloudflare D1 Initial Relational Schema
-- Canonical Game IDs: 'ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe'
-- Compatible with SQLite / Cloudflare D1

PRAGMA foreign_keys = ON;

-- 1. USERS & AUTHENTICATION
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  password_hash TEXT,
  auth_provider TEXT NOT NULL DEFAULT 'email',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);

-- 2. PLAYER PROFILES & SETTINGS
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_key TEXT NOT NULL DEFAULT 'avatar_knight',
  avatar_url TEXT,
  total_matches INTEGER NOT NULL DEFAULT 0,
  total_wins INTEGER NOT NULL DEFAULT 0,
  total_losses INTEGER NOT NULL DEFAULT 0,
  total_draws INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY,
  sound_enabled INTEGER NOT NULL DEFAULT 1,
  music_enabled INTEGER NOT NULL DEFAULT 0,
  vibration_enabled INTEGER NOT NULL DEFAULT 1,
  animation_intensity TEXT NOT NULL DEFAULT 'standard' CHECK (animation_intensity IN ('minimal', 'standard', 'rich')),
  reduced_motion INTEGER NOT NULL DEFAULT 0,
  theme_mode TEXT NOT NULL DEFAULT 'dark' CHECK (theme_mode IN ('dark', 'light', 'system')),
  language_code TEXT NOT NULL DEFAULT 'en',
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. BOT IDENTITY POOL
CREATE TABLE IF NOT EXISTS bot_identity_pool (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL UNIQUE,
  avatar_key TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1
);

-- 4. GAME-SPECIFIC STATISTICS (Normalized by Game + Opponent Category + Format)
CREATE TABLE IF NOT EXISTS game_stats (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe')),
  opponent_category TEXT NOT NULL CHECK (opponent_category IN ('human_online', 'ai_offline', 'ai_fallback', 'pass_and_play')),
  match_format TEXT NOT NULL DEFAULT 'standard',
  matches_played INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  draws INTEGER NOT NULL DEFAULT 0,
  current_streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  queen_pockets INTEGER NOT NULL DEFAULT 0,
  captures_count INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (user_id, game_id, opponent_category, match_format)
);
CREATE INDEX IF NOT EXISTS idx_game_stats_user_game ON game_stats(user_id, game_id);

-- 5. MATCH HISTORY & PARTICIPANTS
CREATE TABLE IF NOT EXISTS match_history (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe')),
  mode TEXT NOT NULL CHECK (mode IN ('online_quick', 'online_private', 'offline_ai', 'pass_and_play')),
  match_format TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('completed', 'abandoned', 'draw', 'void')),
  winner_player_id TEXT,
  is_bot_match INTEGER NOT NULL DEFAULT 0,
  ai_difficulty TEXT CHECK (ai_difficulty IN ('easy', 'medium', 'hard', 'expert')),
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  started_at INTEGER NOT NULL,
  ended_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_match_history_game_ended ON match_history(game_id, ended_at DESC);

CREATE TABLE IF NOT EXISTS match_players (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL,
  user_id TEXT,
  bot_id TEXT,
  seat_index INTEGER NOT NULL,
  team_index INTEGER,
  display_name TEXT NOT NULL,
  is_bot INTEGER NOT NULL DEFAULT 0,
  outcome TEXT NOT NULL CHECK (outcome IN ('win', 'loss', 'draw', 'abandoned')),
  coins_spent INTEGER NOT NULL DEFAULT 0,
  coins_earned INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (match_id) REFERENCES match_history(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (match_id, seat_index)
);
CREATE INDEX IF NOT EXISTS idx_match_players_user ON match_players(user_id, match_id);

CREATE TABLE IF NOT EXISTS match_events (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  actor_seat INTEGER,
  summary_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (match_id) REFERENCES match_history(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_match_events_match ON match_events(match_id);

-- 6. ACHIEVEMENTS & PROGRESSION
CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY,
  game_id TEXT CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe') OR game_id IS NULL),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  requires_human_online INTEGER NOT NULL DEFAULT 0,
  target_value INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_achievements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  achievement_id TEXT NOT NULL,
  unlocked_at INTEGER NOT NULL,
  source_match_id TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
  UNIQUE (user_id, achievement_id)
);
CREATE INDEX IF NOT EXISTS idx_user_achievements_user ON user_achievements(user_id);

CREATE TABLE IF NOT EXISTS achievement_progress (
  user_id TEXT NOT NULL,
  achievement_id TEXT NOT NULL,
  current_value INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, achievement_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
);

-- 7. MULTIPLAYER ROOMS (Persistent Metadata Only; Live State Lives in Durable Objects)
CREATE TABLE IF NOT EXISTS private_rooms (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL UNIQUE,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe')),
  match_format TEXT NOT NULL,
  host_user_id TEXT NOT NULL,
  durable_object_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'closed', 'expired')),
  max_players INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (host_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_private_rooms_code ON private_rooms(room_code);

-- 8. AUTHORITATIVE VIRTUAL COIN ECONOMY
CREATE TABLE IF NOT EXISTS wallets (
  user_id TEXT PRIMARY KEY,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  total_earned INTEGER NOT NULL DEFAULT 0 CHECK (total_earned >= 0),
  total_spent INTEGER NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('ad_reward', 'match_entry_reserve', 'match_entry_refund', 'match_win_online', 'match_win_ai', 'admin_adjustment')),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reference_id TEXT,
  description TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_coin_tx_user_created ON coin_transactions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS match_entry_reservations (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'captured', 'refunded')),
  created_at INTEGER NOT NULL,
  resolved_at INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (match_id, user_id)
);

CREATE TABLE IF NOT EXISTS reward_claims (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  ad_claim_id TEXT NOT NULL UNIQUE,
  ad_network TEXT NOT NULL DEFAULT 'admob',
  coins_granted INTEGER NOT NULL CHECK (coins_granted > 0),
  claim_day_utc TEXT NOT NULL,
  verified_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_reward_claims_user_day ON reward_claims(user_id, claim_day_utc);

-- 9. OFFLINE SYNC IDEMPOTENCY & SECURITY AUDIT
CREATE TABLE IF NOT EXISTS offline_sync_events (
  user_id TEXT NOT NULL,
  client_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  processed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, client_event_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS security_audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  event_category TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warn', 'critical')),
  details_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_security_audit_created ON security_audit_logs(created_at DESC);
