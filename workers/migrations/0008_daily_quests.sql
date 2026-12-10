-- BoardGames Cloudflare version — migration 0008: Daily Missions & Streak Bonus persistence.
-- 1. Adds claimed_daily_quests_date and claimed_daily_quests_json directly on wallets
--    so daily quest claims remain enforced even if coin_transactions rotates past 80 rows.
-- 2. Rebuilds coin_transactions to allow 'quest_reward' and 'streak_bonus' in tx_type.

PRAGMA foreign_keys = OFF;

ALTER TABLE wallets ADD COLUMN claimed_daily_quests_date TEXT;
ALTER TABLE wallets ADD COLUMN claimed_daily_quests_json TEXT NOT NULL DEFAULT '[]';

ALTER TABLE coin_transactions RENAME TO coin_transactions_v7;
CREATE TABLE coin_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  tx_type TEXT NOT NULL CHECK (tx_type IN (
    'starter_bonus', 'daily_reward', 'ad_reward',
    'quest_reward', 'streak_bonus',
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
  FROM coin_transactions_v7;
DROP TABLE coin_transactions_v7;
CREATE INDEX IF NOT EXISTS idx_coin_tx_user_created ON coin_transactions(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_coin_tx_user_idem ON coin_transactions(user_id, idempotency_key);

PRAGMA foreign_keys = ON;
