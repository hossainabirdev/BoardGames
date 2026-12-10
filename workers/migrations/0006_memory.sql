-- BoardGames Cloudflare version — migration 0006: Add Memory Match game ID.
-- Safely rebuilds CHECK-constrained tables to allow 'memory' alongside
-- 'ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe',
-- 'snakes_ladders', and 'uno' on existing D1 databases.
--
-- Why this is required: without it, the CHECK constraints reject the new
-- game ID, so (a) settleFinishedMatch's online_matches insert fails and the
-- whole settlement (including the winner's coin payout) is skipped, and
-- (b) creditAiBotWin's ai_matches insert fails, so offline AI-win coin
-- rewards for Memory Match cannot be claimed.

PRAGMA foreign_keys = OFF;

-- 1. online_matches
ALTER TABLE online_matches RENAME TO online_matches_v5;
CREATE TABLE online_matches (
  match_id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe', 'memory', 'snakes_ladders', 'uno')),
  match_format TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('online_quick', 'online_private')),
  is_bot_match INTEGER NOT NULL DEFAULT 0,
  winner_user_id TEXT,
  player_user_ids_json TEXT NOT NULL DEFAULT '[]',
  ended_at INTEGER NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0
);
INSERT INTO online_matches
  SELECT match_id, game_id, match_format, mode, is_bot_match, winner_user_id, player_user_ids_json, ended_at, duration_seconds
  FROM online_matches_v5;
DROP TABLE online_matches_v5;
CREATE INDEX IF NOT EXISTS idx_online_matches_ended ON online_matches(ended_at DESC);

-- 2. ai_matches
ALTER TABLE ai_matches RENAME TO ai_matches_v5;
CREATE TABLE ai_matches (
  match_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe', 'memory', 'snakes_ladders', 'uno')),
  ai_difficulty TEXT CHECK (ai_difficulty IN ('easy', 'medium', 'hard', 'expert')),
  ended_at INTEGER NOT NULL
);
INSERT INTO ai_matches
  SELECT match_id, user_id, game_id, ai_difficulty, ended_at
  FROM ai_matches_v5;
DROP TABLE ai_matches_v5;
CREATE INDEX IF NOT EXISTS idx_ai_matches_user ON ai_matches(user_id, ended_at DESC);

-- 3. game_stats
ALTER TABLE game_stats RENAME TO game_stats_v5;
CREATE TABLE game_stats (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe', 'memory', 'snakes_ladders', 'uno')),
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
INSERT INTO game_stats
  SELECT id, user_id, game_id, opponent_category, match_format, matches_played, wins, losses, draws, current_streak, best_streak, queen_pockets, captures_count, updated_at
  FROM game_stats_v5;
DROP TABLE game_stats_v5;
CREATE INDEX IF NOT EXISTS idx_game_stats_user_game ON game_stats(user_id, game_id);

-- 4. match_history
ALTER TABLE match_history RENAME TO match_history_v5;
CREATE TABLE match_history (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe', 'memory', 'snakes_ladders', 'uno')),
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
INSERT INTO match_history
  SELECT id, game_id, mode, match_format, status, winner_player_id, is_bot_match, ai_difficulty, duration_seconds, metadata_json, started_at, ended_at
  FROM match_history_v5;
DROP TABLE match_history_v5;
CREATE INDEX IF NOT EXISTS idx_match_history_game_ended ON match_history(game_id, ended_at DESC);

-- 5. achievements
ALTER TABLE achievements RENAME TO achievements_v5;
CREATE TABLE achievements (
  id TEXT PRIMARY KEY,
  game_id TEXT CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe', 'memory', 'snakes_ladders', 'uno') OR game_id IS NULL),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  requires_human_online INTEGER NOT NULL DEFAULT 0,
  target_value INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);
INSERT INTO achievements
  SELECT id, game_id, title, description, requires_human_online, target_value, sort_order
  FROM achievements_v5;
DROP TABLE achievements_v5;

-- 6. private_rooms
ALTER TABLE private_rooms RENAME TO private_rooms_v5;
CREATE TABLE private_rooms (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL UNIQUE,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe', 'memory', 'snakes_ladders', 'uno')),
  match_format TEXT NOT NULL,
  host_user_id TEXT NOT NULL,
  durable_object_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'closed', 'expired')),
  max_players INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (host_user_id) REFERENCES users(id) ON DELETE CASCADE
);
INSERT INTO private_rooms
  SELECT id, room_code, game_id, match_format, host_user_id, durable_object_id, status, max_players, expires_at, created_at
  FROM private_rooms_v5;
DROP TABLE private_rooms_v5;
CREATE INDEX IF NOT EXISTS idx_private_rooms_code ON private_rooms(room_code);

PRAGMA foreign_keys = ON;
