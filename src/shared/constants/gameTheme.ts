import type { GameId } from '../types/domain';

export interface GameVisualTheme {
  accentButton: string;
  hoverBorder: string;
  selectedCard: string;
  iconBox: string;
  badgeText: string;
  barFill: string;
  subtitle: string;
}

export const GAME_VISUAL_THEMES: Record<GameId, GameVisualTheme> = {
  ludo: {
    accentButton:
      'bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-600 border border-rose-700 border-b-[3px] border-b-rose-800 active:border-b active:translate-y-[1px] text-white shadow-sm shadow-rose-600/25',
    hoverBorder: 'hover:border-rose-400 dark:hover:border-rose-500/60',
    selectedCard:
      'border-rose-500 ring-2 ring-rose-500/25 shadow-md',
    iconBox:
      'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/25',
    badgeText: 'text-rose-600 dark:text-rose-400',
    barFill: 'bg-rose-500',
    subtitle: '2P & 4P · Dice Race',
  },
  chess: {
    accentButton:
      'bg-gradient-to-b from-slate-800 to-slate-900 hover:from-slate-700 hover:to-slate-900 dark:from-indigo-500 dark:to-indigo-600 dark:hover:from-indigo-400 dark:hover:to-indigo-600 border border-slate-950 border-b-[3px] border-b-black dark:border-indigo-700 dark:border-b-indigo-800 active:border-b active:translate-y-[1px] text-white shadow-sm shadow-slate-900/20',
    hoverBorder: 'hover:border-indigo-400 dark:hover:border-indigo-500/60',
    selectedCard:
      'border-indigo-500 ring-2 ring-indigo-500/25 shadow-md',
    iconBox:
      'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25',
    badgeText: 'text-indigo-600 dark:text-indigo-400',
    barFill: 'bg-indigo-500',
    subtitle: '8x8 FIDE · Clock',
  },
  carrom: {
    accentButton:
      'bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-600 border border-amber-700 border-b-[3px] border-b-amber-800 active:border-b active:translate-y-[1px] text-white shadow-sm shadow-amber-600/25',
    hoverBorder: 'hover:border-amber-400 dark:hover:border-amber-500/60',
    selectedCard:
      'border-amber-500 ring-2 ring-amber-500/25 shadow-md',
    iconBox:
      'bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25',
    badgeText: 'text-amber-600 dark:text-amber-400',
    barFill: 'bg-amber-500',
    subtitle: 'Singles & Doubles',
  },
  connect4: {
    accentButton:
      'bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-600 border border-blue-700 border-b-[3px] border-b-blue-800 active:border-b active:translate-y-[1px] text-white shadow-sm shadow-blue-600/25',
    hoverBorder: 'hover:border-blue-400 dark:hover:border-blue-500/60',
    selectedCard:
      'border-blue-500 ring-2 ring-blue-500/25 shadow-md',
    iconBox:
      'bg-blue-500/12 text-blue-600 dark:text-blue-400 border border-blue-500/25',
    badgeText: 'text-blue-600 dark:text-blue-400',
    barFill: 'bg-blue-500',
    subtitle: '7x6 Gravity Drop',
  },
};
