-- BoardGames Cloudflare version — D1 migration 0002
-- Extends 0001_initial_schema.sql (the repo's own Phase 7 schema) with the
-- columns/tables the Express persistenceStore actually uses.
--
-- Why this file exists: 0001 was written for the planned Phase 7 data model.
-- The live server stores MORE per wallet (daily claims, ad-free time, trial,
-- referral, username-change cooldown) and keeps friends, password-reset
-- codes, bug reports and leaderboard snapshots that 0001 does not have.
-- Nothing in 0001 is changed — this file only ADDS.
--
-- Tables from 0001 that the Worker v1 does NOT write yet (kept for Phase 7):
--   game_stats, match_history, match_players, match_events, achievements,
--   user_achievements, achievement_progress, match_entry_reservations.
-- The Worker computes the leaderboard from online_matches / ai_matches
-- (below), exactly like the Express server computed it from its JSON arrays.

PRAGMA foreign_keys = ON;

-- 1. users: the Express StoredUserAccount keeps profile fields on the user
--    row itself (username/displayName/avatar/country/recovery email).
--    0001 splits them into `profiles`; the Worker joins users+profiles for
--    reads but keeps the authoritative profile fields on `users` so the
--    ported store methods behave identically (incl. UNIQUE username/email).
ALTER TABLE users ADD COLUMN username TEXT;
ALTER TABLE users ADD COLUMN password_salt TEXT;
ALTER TABLE users ADD COLUMN display_name TEXT;
ALTER TABLE users ADD COLUMN avatar_key TEXT NOT NULL DEFAULT 'royal_crown';
ALTER TABLE users ADD COLUMN country_code TEXT NOT NULL DEFAULT 'GLOBAL';
ALTER TABLE users ADD COLUMN recovery_email TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- 2. wallets: add every field StoredWallet carries.
ALTER TABLE wallets ADD COLUMN daily_ad_claims_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE wallets ADD COLUMN daily_ad_claims_date TEXT;
ALTER TABLE wallets ADD COLUMN last_daily_claim_at INTEGER;
ALTER TABLE wallets ADD COLUMN last_daily_claim_date TEXT;
ALTER TABLE wallets ADD COLUMN ad_free_until INTEGER;
ALTER TABLE wallets ADD COLUMN trial_claimed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE wallets ADD COLUMN referral_code TEXT;
ALTER TABLE wallets ADD COLUMN referral_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE wallets ADD COLUMN referred_by_user_id TEXT;
ALTER TABLE wallets ADD COLUMN last_username_changed_at INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS idx_wallets_referral_code ON wallets(referral_code);

-- 3. coin_transactions: the Express CoinTransactionType enum has 12 values;
--    0001's CHECK only allowed 6. Widen it to the full enum used by the
--    server (starter_bonus, daily_reward, profile name/username changes,
--    referral_reward, subscription/monthly-pass purchases).
--    SQLite cannot ALTER a CHECK, so the table is rebuilt (it is empty at
--    first deploy; on an existing DB copy rows across first).
ALTER TABLE coin_transactions RENAME TO coin_transactions_v1;
CREATE TABLE coin_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  tx_type TEXT NOT NULL CHECK (tx_type IN (
    'starter_bonus', 'daily_reward', 'ad_reward',
    'match_entry_reserve', 'match_entry_refund',
    'match_win_online', 'match_win_ai',
    'profile_name_change', 'profile_username_change',
    'referral_reward', 'subscription_purchase', 'monthly_pass_purchase',
    'admin_adjustment', 'guest_wallet_migration'
  )),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reference_id TEXT,
  description TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
INSERT INTO coin_transactions
  SELECT id, user_id, idempotency_key, tx_type, amount, balance_after,
         reference_id, description, created_at
  FROM coin_transactions_v1;
DROP TABLE coin_transactions_v1;
CREATE INDEX IF NOT EXISTS idx_coin_tx_user_created ON coin_transactions(user_id, created_at DESC);
-- Per-user idempotency: the Express store dedupes by (user, idempotencyKey).
CREATE UNIQUE INDEX IF NOT EXISTS idx_coin_tx_user_idem ON coin_transactions(user_id, idempotency_key);

-- 4. Friends: one-way, max 50 per user, newest first (Express friendsByUser).
--    Profile fields are NOT denormalised here — the Worker hydrates them by
--    JOINing users at read time, exactly like listFriends does.
CREATE TABLE IF NOT EXISTS friends (
  user_id TEXT NOT NULL,
  friend_user_id TEXT NOT NULL,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, friend_user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (friend_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_friends_user_added ON friends(user_id, added_at DESC);

-- 5. Password-reset codes: Express keeps them in an in-memory Map (lost on
--    restart). In the Worker they live in D1 so a code survives deploys.
--    Code itself is stored only as its SHA-256 hex (never plaintext).
CREATE TABLE IF NOT EXISTS password_resets (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 6. Bug reports: Express keeps the last 200 in process memory.
--    The Worker persists them so reports survive restarts.
CREATE TABLE IF NOT EXISTS bug_reports (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  reply_email TEXT,
  user_id TEXT,
  username TEXT,
  app_version TEXT NOT NULL DEFAULT '1.4.0',
  submitted_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bug_reports_submitted ON bug_reports(submitted_at DESC);

-- 7. Leaderboard snapshots: one row per category, valid for one 12h cycle.
CREATE TABLE IF NOT EXISTS leaderboard_snapshots (
  category TEXT PRIMARY KEY,
  cycle_key TEXT NOT NULL,
  generated_at INTEGER NOT NULL,
  next_update_at INTEGER NOT NULL,
  ranked_json TEXT NOT NULL
);

-- 8. Online + AI matches: the Express store keeps two capped arrays
--    (matches: newest 500, aiMatches: newest 1000). The Worker stores them
--    as rows; leaderboard computation reads the newest rows.
CREATE TABLE IF NOT EXISTS online_matches (
  match_id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe')),
  match_format TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('online_quick', 'online_private')),
  is_bot_match INTEGER NOT NULL DEFAULT 0,
  winner_user_id TEXT,
  player_user_ids_json TEXT NOT NULL DEFAULT '[]',
  ended_at INTEGER NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_online_matches_ended ON online_matches(ended_at DESC);

CREATE TABLE IF NOT EXISTS ai_matches (
  match_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL CHECK (game_id IN ('ludo', 'chess', 'carrom', 'connect4', 'checkers', 'tictactoe')),
  ai_difficulty TEXT CHECK (ai_difficulty IN ('easy', 'medium', 'hard', 'expert')),
  ended_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_matches_user ON ai_matches(user_id, ended_at DESC);

-- 9. Wallets + coin_transactions WITHOUT a foreign key to users.
--    Guest wallets (user_id 'bv_...') have NO users row — the original JSON
--    store kept wallets for guests too. 0001 declared FKs on both tables,
--    which would reject guest rows in D1, so both tables are rebuilt here
--    without the FK (data is copied across; the tables are empty at first
--    deploy). Deletes are handled in code (deleteUserAccount), like the
--    original, which also deleted wallet + indexes explicitly.
ALTER TABLE wallets RENAME TO wallets_v1;
CREATE TABLE wallets (
  user_id TEXT PRIMARY KEY,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  total_earned INTEGER NOT NULL DEFAULT 0 CHECK (total_earned >= 0),
  total_spent INTEGER NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
  updated_at INTEGER NOT NULL,
  daily_ad_claims_used INTEGER NOT NULL DEFAULT 0,
  daily_ad_claims_date TEXT,
  last_daily_claim_at INTEGER,
  last_daily_claim_date TEXT,
  ad_free_until INTEGER,
  trial_claimed INTEGER NOT NULL DEFAULT 0,
  referral_code TEXT,
  referral_count INTEGER NOT NULL DEFAULT 0,
  referred_by_user_id TEXT,
  last_username_changed_at INTEGER
);
INSERT INTO wallets
  SELECT user_id, balance, total_earned, total_spent, updated_at,
         daily_ad_claims_used, daily_ad_claims_date, last_daily_claim_at,
         last_daily_claim_date, ad_free_until, trial_claimed, referral_code,
         referral_count, referred_by_user_id, last_username_changed_at
  FROM wallets_v1;
DROP TABLE wallets_v1;
CREATE UNIQUE INDEX IF NOT EXISTS idx_wallets_referral_code ON wallets(referral_code);

ALTER TABLE coin_transactions RENAME TO coin_transactions_v2;
CREATE TABLE coin_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  tx_type TEXT NOT NULL CHECK (tx_type IN (
    'starter_bonus', 'daily_reward', 'ad_reward',
    'match_entry_reserve', 'match_entry_refund',
    'match_win_online', 'match_win_ai',
    'profile_name_change', 'profile_username_change',
    'referral_reward', 'subscription_purchase', 'monthly_pass_purchase',
    'admin_adjustment', 'guest_wallet_migration'
  )),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reference_id TEXT,
  description TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
INSERT INTO coin_transactions
  SELECT id, user_id, idempotency_key, tx_type, amount, balance_after,
         reference_id, description, created_at
  FROM coin_transactions_v2;
DROP TABLE coin_transactions_v2;
CREATE INDEX IF NOT EXISTS idx_coin_tx_user_created ON coin_transactions(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_coin_tx_user_idem ON coin_transactions(user_id, idempotency_key);

-- 10. Rate-limit / security-guard state.
--     The Express server kept these in process memory (lost on restart).
--     The Worker keeps them in D1 so limits survive deploys and apply
--     across isolates. Same windows/limits as the Express guards.
CREATE TABLE IF NOT EXISTS rate_limit_hits (
  key TEXT NOT NULL,
  hit_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limit_key_at ON rate_limit_hits(key, hit_at);

CREATE TABLE IF NOT EXISTS login_guard_state (
  key TEXT PRIMARY KEY,
  state_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ad_consumed (
  user_id TEXT NOT NULL,
  ad_session_id TEXT NOT NULL,
  consumed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, ad_session_id)
);

CREATE TABLE IF NOT EXISTS ad_last_claim (
  user_id TEXT PRIMARY KEY,
  last_claim_at INTEGER NOT NULL
);
