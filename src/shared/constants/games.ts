import type { GameDefinition, GameId, UpcomingGameSlot } from '../types/domain';

export const OFFICIAL_GAME_ORDER: readonly GameId[] = [
  'ludo',
  'chess',
  'carrom',
  'connect4',
] as const;

export const HOME_HERO_ART = '/src/assets/images/boardverse_home_hero_1796655421272.jpg';

export const GAME_CATALOG: readonly GameDefinition[] = [
  {
    id: 'ludo',
    order: 1,
    name: 'Ludo',
    tagline: 'Classic 2P–4P & Star 5P–6P race',
    description:
      'Tactical dice strategy with safe-zone timing, captures, and exact home entry across 2P to 6P classic and hexagonal boards.',
    imageUrl: '/src/assets/images/ludo_play_art_1796655421846.jpg',
    formats: [
      {
        id: '2p',
        label: '2 Players',
        playerCount: 2,
        summary: 'Head-to-head diagonal race with four pawns each.',
      },
      {
        id: '3p',
        label: '3 Players',
        playerCount: 3,
        summary: 'Three-corner race on classic cross board.',
      },
      {
        id: '4p',
        label: '4 Players',
        playerCount: 4,
        summary: 'Full four-quadrant tabletop battle.',
      },
      {
        id: '5p',
        label: '5 Players',
        playerCount: 5,
        summary: 'Five-seat battle on the 6-arm hexagonal Star Ludo board.',
      },
      {
        id: '6p',
        label: '6 Players',
        playerCount: 6,
        summary: 'Full 6-player radial Star Ludo championship.',
      },
    ],
    enginePhaseLabel: 'Playable (2P–6P)',
    isEngineAvailable: true,
  },
  {
    id: 'chess',
    order: 2,
    name: 'Chess',
    tagline: 'Standard 8x8 FIDE rules & clock',
    description:
      'Complete legal move validation including castling, en passant, promotion, draw rules, and adjustable chess clocks.',
    imageUrl: '/src/assets/images/chess_play_art_1796655422808.jpg',
    formats: [
      {
        id: 'standard',
        label: 'Standard 1v1',
        playerCount: 2,
        summary: 'Classical or timed 8x8 match with full notation.',
      },
    ],
    enginePhaseLabel: 'Playable Offline (Phase 3)',
    isEngineAvailable: true,
  },
  {
    id: 'carrom',
    order: 3,
    name: 'Carrom',
    tagline: 'Deterministic 2D strike & pocket physics',
    description:
      'Precision striker aiming, rebound angles, Queen cover rules, and synchronized physics in Singles and Doubles.',
    imageUrl: '/src/assets/images/carrom_play_art_1796655422412.jpg',
    formats: [
      {
        id: 'singles',
        label: 'Singles 1v1',
        playerCount: 2,
        summary: 'Black vs White coins with Queen cover scoring.',
      },
      {
        id: 'doubles',
        label: 'Doubles 2v2',
        playerCount: 4,
        summary: 'Four-seat team play across opposite baselines.',
      },
    ],
    enginePhaseLabel: 'Playable Offline (Phase 4)',
    isEngineAvailable: true,
  },
  {
    id: 'connect4',
    order: 4,
    name: 'Connect 4',
    tagline: 'Vertical 7x6 gravity strategy',
    description:
      'Fast tactical disc drops with horizontal, vertical, and diagonal line detection against Minimax alpha-beta AI.',
    imageUrl: '/src/assets/images/connect4_play_art_1796655424798.jpg',
    formats: [
      {
        id: 'standard',
        label: 'Standard 1v1',
        playerCount: 2,
        summary: '7 columns by 6 rows with crimson and gold discs.',
      },
    ],
    enginePhaseLabel: 'Playable Offline (Phase 5)',
    isEngineAvailable: true,
  },
] as const;

export const UPCOMING_GAME_SLOTS: readonly UpcomingGameSlot[] = [
  {
    id: 'snakes_and_ladders',
    order: 5,
    name: 'Snakes & Ladders',
    tagline: '10×10 classic climb & slide tabletop race up to 6 players.',
    playersLabel: '2P–6P',
    statusLabel: 'Slot Reserved',
    accentGradient: 'from-emerald-500/15 to-teal-500/10 border-emerald-500/30',
  },
  {
    id: 'checkers',
    order: 6,
    name: 'Checkers / Draughts',
    tagline: '8×8 forced-capture diagonal tactics with King promotions.',
    playersLabel: '1v1',
    statusLabel: 'Slot Reserved',
    accentGradient: 'from-purple-500/15 to-indigo-500/10 border-purple-500/30',
  },
  {
    id: 'uno_cards',
    order: 7,
    name: 'Color Cards Arena',
    tagline: 'Fast turn-based action card duels for local & online rooms.',
    playersLabel: '2P–6P',
    statusLabel: 'Expansion Ready',
    accentGradient: 'from-amber-500/15 to-orange-500/10 border-amber-500/30',
  },
] as const;

export function getGameById(gameId: GameId): GameDefinition {
  const found = GAME_CATALOG.find((g) => g.id === gameId);
  if (!found) {
    throw new Error(`Unknown canonical game ID: ${gameId}`);
  }
  return found;
}
