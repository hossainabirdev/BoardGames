import type { AdFreePlanId, AiDifficulty } from '../types/domain';

export const AI_BOT_REWARD_BY_DIFFICULTY: Record<AiDifficulty, number> = {
  easy: 5,
  medium: 10,
  hard: 18,
  expert: 30,
};

export function getAiBotWinReward(difficulty?: AiDifficulty): number {
  if (!difficulty) return AI_BOT_REWARD_BY_DIFFICULTY.medium;
  return AI_BOT_REWARD_BY_DIFFICULTY[difficulty] ?? AI_BOT_REWARD_BY_DIFFICULTY.medium;
}

export const COIN_ECONOMY = {
  STARTER_COINS_CLOUD: 100,
  STARTER_COINS_GUEST: 60,
  DAILY_FREE_REWARD: 15,
  REWARDED_AD_COINS: 40,
  REWARDED_AD_DAILY_LIMIT: 5,
  REWARDED_AD_DURATION_SECONDS: 5,
  ONLINE_MATCH_ENTRY_FEE: 20,
  ONLINE_MATCH_WIN_PAYOUT: 40,
  AI_BOT_WIN_REWARD: 10,
  DISPLAY_NAME_CHANGE_COST: 50,
  USERNAME_CHANGE_COST: 100,
  USERNAME_CHANGE_COOLDOWN_MS: 365 * 24 * 60 * 60 * 1000,
  REFERRAL_SHARE_REWARD: 200,
  CLOUD_LOGIN_TRIAL_DAYS: 2,
  INTERSTITIAL_AD_SECONDS: 4,
} as const;

export interface AdFreeSubscriptionPlan {
  id: AdFreePlanId;
  label: string;
  durationDays: number;
  coinCost: number;
  badgeText: string;
  description: string;
}

export const AD_FREE_PLANS: readonly AdFreeSubscriptionPlan[] = [
  {
    id: '7d',
    label: '7 Days Pass',
    durationDays: 7,
    coinCost: 150,
    badgeText: 'Weekly',
    description: 'Zero match-end ads across all 4 games for 7 full days.',
  },
  {
    id: '30d',
    label: '1 Month Pass',
    durationDays: 30,
    coinCost: 450,
    badgeText: 'Popular',
    description: 'Ad-free experience everywhere for 30 days.',
  },
  {
    id: '90d',
    label: '3 Months Pass',
    durationDays: 90,
    coinCost: 1000,
    badgeText: 'Best Value',
    description: 'Full 90 days of uninterrupted ad-free gameplay.',
  },
] as const;

export interface CountryOption {
  code: string;
  name: string;
}

export const COUNTRY_OPTIONS: readonly CountryOption[] = [
  { code: 'BD', name: 'Bangladesh' },
  { code: 'US', name: 'United States' },
  { code: 'IN', name: 'India' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'PK', name: 'Pakistan' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'JP', name: 'Japan' },
  { code: 'BR', name: 'Brazil' },
  { code: 'SA', name: 'Saudi Arabia' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'SG', name: 'Singapore' },
  { code: 'ID', name: 'Indonesia' },
  { code: 'ES', name: 'Spain' },
  { code: 'IT', name: 'Italy' },
  { code: 'TR', name: 'Turkey' },
  { code: 'NG', name: 'Nigeria' },
  { code: 'GLOBAL', name: 'International' },
] as const;

export function normalizeCountryCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'GLOBAL';
  const upper = raw.trim().toUpperCase();
  return COUNTRY_OPTIONS.some((c) => c.code === upper) ? upper : 'GLOBAL';
}

export function getCountryName(code?: string): string {
  const found = COUNTRY_OPTIONS.find((c) => c.code === (code ?? 'GLOBAL'));
  return found?.name ?? 'International';
}
