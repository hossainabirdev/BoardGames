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

export function pickRandomBotIdentity(excludeIds: string[] = []): BotIdentity {
  const candidates = BOT_IDENTITY_POOL.filter(
    (bot) => !excludeIds.includes(bot.id),
  );
  const pool = candidates.length > 0 ? candidates : BOT_IDENTITY_POOL;
  const randomIndex = Math.floor(Math.random() * pool.length);
  return pool[randomIndex];
}

export function pickUniqueBotIdentities(count: number): BotIdentity[] {
  const picked: BotIdentity[] = [];
  for (let i = 0; i < count; i += 1) {
    picked.push(pickRandomBotIdentity(picked.map((b) => b.id)));
  }
  return picked;
}
