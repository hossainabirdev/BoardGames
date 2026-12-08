import type {
  AdFreePlanId,
  AiDifficulty,
  CurrencyCode,
  PaidPassId,
} from '../types/domain';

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
  REWARDED_AD_DAILY_LIMIT: 10,
  REWARDED_AD_DURATION_SECONDS: 15,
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

export interface PaidMonthlyPassPackage {
  id: PaidPassId;
  label: string;
  durationDays: number;
  usdPrice: number;
  bonusCoins: number;
  badgeText?: string;
  description: string;
}

export const PAID_MONTHLY_PASSES: readonly PaidMonthlyPassPackage[] = [
  {
    id: 'monthly_starter',
    label: 'Monthly Starter Pass',
    durationDays: 30,
    usdPrice: 2.0,
    bonusCoins: 300,
    badgeText: 'Starts at $2',
    description: '30 days completely ad-free + 300 coins delivered to your wallet.',
  },
  {
    id: 'monthly_pro',
    label: 'Monthly Pro Pass',
    durationDays: 30,
    usdPrice: 5.0,
    bonusCoins: 900,
    badgeText: 'Most Popular',
    description: '30 days ad-free across every mode + 900 coins bonus bundle.',
  },
  {
    id: 'season_royal',
    label: 'Season Royal Pass',
    durationDays: 90,
    usdPrice: 9.0,
    bonusCoins: 2200,
    badgeText: 'Best Value',
    description: '90 days full ad-free status + 2,200 coins champion stash.',
  },
] as const;

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  rateFromUsd: number;
  decimals: number;
}

export const SUPPORTED_CURRENCIES: readonly CurrencyConfig[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', rateFromUsd: 1, decimals: 2 },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', rateFromUsd: 120, decimals: 0 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', rateFromUsd: 85, decimals: 0 },
  { code: 'EUR', symbol: '€', name: 'Euro', rateFromUsd: 0.92, decimals: 2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', rateFromUsd: 0.79, decimals: 2 },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', rateFromUsd: 3.75, decimals: 2 },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', rateFromUsd: 3.67, decimals: 2 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', rateFromUsd: 1.38, decimals: 2 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', rateFromUsd: 1.54, decimals: 2 },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', rateFromUsd: 4.45, decimals: 2 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', rateFromUsd: 1.34, decimals: 2 },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', rateFromUsd: 15800, decimals: 0 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', rateFromUsd: 152, decimals: 0 },
] as const;

const COUNTRY_TO_CURRENCY: Record<string, CurrencyCode> = {
  BD: 'BDT',
  IN: 'INR',
  US: 'USD',
  GB: 'GBP',
  DE: 'EUR',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  SA: 'SAR',
  AE: 'AED',
  CA: 'CAD',
  AU: 'AUD',
  MY: 'MYR',
  SG: 'SGD',
  ID: 'IDR',
  JP: 'JPY',
};

export function getCurrencyForCountry(countryCode?: string): CurrencyCode {
  if (!countryCode) return 'USD';
  return COUNTRY_TO_CURRENCY[countryCode.toUpperCase()] ?? 'USD';
}

export function formatCurrencyPrice(usdPrice: number, currencyCode: CurrencyCode): {
  amount: number;
  formatted: string;
  currency: CurrencyConfig;
} {
  const currency =
    SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode) ?? SUPPORTED_CURRENCIES[0];
  const raw = usdPrice * currency.rateFromUsd;
  const amount =
    currency.decimals === 0 ? Math.round(raw) : Number(raw.toFixed(currency.decimals));
  const displayVal =
    currency.decimals === 0
      ? amount.toLocaleString()
      : amount.toFixed(currency.decimals);
  return {
    amount,
    formatted: `${currency.symbol}${displayVal} ${currency.code}`,
    currency,
  };
}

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
