import type { AvatarKey, BotIdentity } from '../types/domain';

const BOT_AVATARS: readonly AvatarKey[] = [
  'obsidian_knight',
  'crimson_striker',
  'emerald_dice',
  'sapphire_rook',
  'golden_queen',
  'violet_falcon',
  'slate_tiger',
  'royal_crown',
  'shadow_ninja',
  'cyber_bot',
  'astro_voyager',
  'mystic_wizard',
  'arctic_wolf',
  'bamboo_panda',
  'ember_fox',
  'midnight_cat',
  'crimson_samurai',
  'pirate_captain',
  'sun_pharaoh',
  'street_dj',
  'sakura_archer',
  'inferno_dragon',
  'forest_owl',
  'golden_chef',
];

const BOT_COUNTRIES = [
  'BD',
  'IN',
  'US',
  'GB',
  'PK',
  'CA',
  'SG',
  'MY',
  'AE',
  'DE',
  'AU',
  'FR',
] as const;

const BOT_NAMES = [
  'Alex Bot',
  'David Bot',
  'Maya Bot',
  'Liam Bot',
  'Sofia Bot',
  'Noah Bot',
  'Aria Bot',
  'Lucas Bot',
  'Zara Bot',
  'Ethan Bot',
  'Nadia Bot',
  'Oliver Bot',
  'Kiran Bot',
  'Elena Bot',
  'Rohan Bot',
  'Chloe Bot',
  'Daniel Bot',
  'Hannah Bot',
  'Ayaan Bot',
  'Tariq Bot',
  'Sadia Bot',
  'Nafis Bot',
  'Kenji Bot',
  'Mei Bot',
] as const;

const ONLINE_OPPONENT_NAMES = [
  'Alex Mercer',
  'David Park',
  'Maya Lin',
  'Liam Patel',
  'Sofia Gomez',
  'Noah Kim',
  'Aria Chen',
  'Lucas Silva',
  'Zara Ahmed',
  'Ethan Brooks',
  'Nadia Khan',
  'Oliver Reid',
  'Kiran Nair',
  'Elena Novak',
  'Rohan Verma',
  'Chloe Martin',
  'Daniel Cho',
  'Hannah Weber',
  'Ayaan Chowdhury',
  'Tariq Mahmood',
  'Sadia Rahman',
  'Nafis Karim',
  'Kenji Sato',
  'Mei Tanaka',
] as const;

export interface OnlineOpponentIdentity {
  id: string;
  displayName: string;
  avatarKey: AvatarKey;
  countryCode: string;
}

export const BOT_IDENTITY_POOL: readonly BotIdentity[] = BOT_NAMES.map(
  (displayName, index) => ({
    id: `bot_${displayName.toLowerCase().replace(/\s+/g, '_')}`,
    displayName,
    avatarKey: BOT_AVATARS[index % BOT_AVATARS.length],
    countryCode: BOT_COUNTRIES[index % BOT_COUNTRIES.length],
    label: 'BOT',
    isBot: true,
  }),
);

export const ONLINE_OPPONENT_POOL: readonly OnlineOpponentIdentity[] =
  ONLINE_OPPONENT_NAMES.map((displayName, index) => ({
    id: `opp_${displayName.toLowerCase().replace(/\s+/g, '_')}`,
    displayName,
    avatarKey: BOT_AVATARS[index % BOT_AVATARS.length],
    countryCode: BOT_COUNTRIES[index % BOT_COUNTRIES.length],
  }));

export function pickRandomBotIdentity(excludeIds: string[] = []): BotIdentity {
  const candidates = BOT_IDENTITY_POOL.filter(
    (bot) => !excludeIds.includes(bot.id),
  );
  const pool = candidates.length > 0 ? candidates : BOT_IDENTITY_POOL;
  const randomIndex = Math.floor(Math.random() * pool.length);
  return pool[randomIndex];
}

export function pickRandomOnlineOpponentIdentity(
  excludeIds: string[] = [],
  randomFloat = Math.random(),
): OnlineOpponentIdentity {
  const candidates = ONLINE_OPPONENT_POOL.filter(
    (opp) => !excludeIds.includes(opp.id),
  );
  const pool = candidates.length > 0 ? candidates : ONLINE_OPPONENT_POOL;
  const bounded = Math.max(0, Math.min(0.999999, randomFloat));
  const randomIndex = Math.floor(bounded * pool.length);
  return pool[randomIndex];
}

/**
 * Weighted online matchmaking difficulty distribution:
 * - Memory Match: 35% easy, 45% medium, 20% hard, 0% expert (prevents unfair memory lottery).
 * - Other games: 20% easy, 45% medium, 25% hard, 10% expert.
 */
export function pickWeightedAiDifficulty(
  gameId?: string,
  randomFloat = Math.random(),
): 'easy' | 'medium' | 'hard' | 'expert' {
  const r = Math.max(0, Math.min(0.999999, randomFloat));
  if (gameId === 'memory') {
    if (r < 0.35) return 'easy';
    if (r < 0.8) return 'medium';
    return 'hard';
  }
  if (r < 0.2) return 'easy';
  if (r < 0.65) return 'medium';
  if (r < 0.9) return 'hard';
  return 'expert';
}

export function pickUniqueBotIdentities(count: number): BotIdentity[] {
  const picked: BotIdentity[] = [];
  for (let i = 0; i < count; i += 1) {
    picked.push(pickRandomBotIdentity(picked.map((b) => b.id)));
  }
  return picked;
}
