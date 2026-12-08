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
];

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
] as const;

export const BOT_IDENTITY_POOL: readonly BotIdentity[] = BOT_NAMES.map(
  (displayName, index) => ({
    id: `bot_${displayName.toLowerCase().replace(/\s+/g, '_')}`,
    displayName,
    avatarKey: BOT_AVATARS[index % BOT_AVATARS.length],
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
