import type { MemoryGameState, MemorySymbolId } from '../../engines/memory/memoryEngine';
import type { AiDifficulty } from '../../shared/types/domain';

interface DifficultyMemoryProfile {
  /** Number of recent flip events the bot reliably keeps in active memory. */
  memoryWindow: number;
  /** Probability of recalling/using a known match when one is inside active memory. */
  recallAccuracy: number;
  /** Probability of preferring never-seen cards when exploring blindly. */
  smartProbeChance: number;
}

const MEMORY_AI_PROFILES: Record<AiDifficulty, DifficultyMemoryProfile> = {
  easy: {
    memoryWindow: 3,
    recallAccuracy: 0.3,
    smartProbeChance: 0.25,
  },
  medium: {
    memoryWindow: 7,
    recallAccuracy: 0.6,
    smartProbeChance: 0.5,
  },
  hard: {
    memoryWindow: 14,
    recallAccuracy: 0.82,
    smartProbeChance: 0.78,
  },
  expert: {
    memoryWindow: 22,
    recallAccuracy: 0.92,
    smartProbeChance: 0.9,
  },
};

function randomElement<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

export interface SanitizedMemoryCard {
  index: number;
  matchedBy: 0 | 1 | 2;
  /** Present ONLY when the card is already matched or is the currently face-up firstPick. */
  visibleSymbolId: MemorySymbolId | null;
}

export interface SanitizedMemoryView {
  cards: SanitizedMemoryCard[];
  firstPick: number | null;
  firstPickSymbolId: MemorySymbolId | null;
  moveHistory: MemoryGameState['moveHistory'];
}

/**
 * Strips all hidden face-down card identities so the bot physically cannot
 * peek at unrevealed cards — only matched cards, the active face-up `firstPick`,
 * and previously flipped `moveHistory` entries are visible.
 */
export function sanitizeMemoryStateForAi(
  state: MemoryGameState,
): SanitizedMemoryView {
  const cards: SanitizedMemoryCard[] = state.cards.map((card) => {
    const isRevealed = card.matchedBy !== 0 || card.index === state.firstPick;
    return {
      index: card.index,
      matchedBy: card.matchedBy,
      visibleSymbolId: isRevealed ? card.symbolId : null,
    };
  });

  const firstPickSymbolId =
    state.firstPick !== null
      ? (cards[state.firstPick]?.visibleSymbolId ?? null)
      : null;

  return {
    cards,
    firstPick: state.firstPick,
    firstPickSymbolId,
    moveHistory: state.moveHistory,
  };
}

/**
 * Fair, human-paced Memory Match bot that relies exclusively on visible `moveHistory`
 * (cards previously flipped during this match) with difficulty-scaled memory window & recall:
 * - On pick #1, captures a remembered pair based on difficulty recall accuracy.
 * - Explores unseen cards probabilistically rather than playing with perfect memory.
 * - Never peeks at face-down unrevealed cards on the board.
 */
export function chooseMemoryCard(
  state: MemoryGameState,
  difficulty: AiDifficulty,
  rng: () => number = Math.random,
): number {
  const view = sanitizeMemoryStateForAi(state);
  const unmatchedIndices = view.cards
    .filter((card) => card.matchedBy === 0 && card.index !== view.firstPick)
    .map((card) => card.index);

  if (unmatchedIndices.length === 0) {
    throw new Error('No playable cards remain on the Memory Match board.');
  }

  const profile = MEMORY_AI_PROFILES[difficulty];
  const visibleSlice =
    profile.memoryWindow === Number.POSITIVE_INFINITY
      ? view.moveHistory
      : view.moveHistory.slice(-profile.memoryWindow);

  // Latest remembered symbol per card index (filtered to still-unmatched cards)
  const unmatchedSet = new Set(unmatchedIndices);
  const rememberedMap = new Map<number, MemorySymbolId>();
  for (const record of visibleSlice) {
    if (unmatchedSet.has(record.index)) {
      rememberedMap.set(record.index, record.symbolId);
    }
  }

  const unseenIndices = unmatchedIndices.filter((idx) => !rememberedMap.has(idx));

  // Case 1: Pick #2 of the current turn — firstPick card is currently face-up!
  if (view.firstPick !== null && view.firstPickSymbolId !== null) {
    const faceUpSymbol = view.firstPickSymbolId;
    const matchingPartner = unmatchedIndices.find(
      (idx) => rememberedMap.get(idx) === faceUpSymbol,
    );

    if (matchingPartner !== undefined && rng() <= profile.recallAccuracy) {
      return matchingPartner;
    }

    if (unseenIndices.length > 0 && rng() <= profile.smartProbeChance) {
      return randomElement(unseenIndices, rng);
    }

    return randomElement(unmatchedIndices, rng);
  }

  // Case 2: Pick #1 of the turn — look for any remembered matching pair
  const seenBySymbol = new Map<MemorySymbolId, number[]>();
  for (const [cardIdx, symbolId] of rememberedMap.entries()) {
    const group = seenBySymbol.get(symbolId);
    if (group) {
      group.push(cardIdx);
    } else {
      seenBySymbol.set(symbolId, [cardIdx]);
    }
  }

  const knownPairs: [number, number][] = [];
  for (const indices of seenBySymbol.values()) {
    if (indices.length >= 2) {
      knownPairs.push([indices[0], indices[1]]);
    }
  }

  if (knownPairs.length > 0 && rng() <= profile.recallAccuracy) {
    const chosenPair = randomElement(knownPairs, rng);
    return rng() < 0.5 ? chosenPair[0] : chosenPair[1];
  }

  // Smart exploration: prefer strictly unseen cards over single seen cards
  if (unseenIndices.length > 0 && rng() <= profile.smartProbeChance) {
    return randomElement(unseenIndices, rng);
  }

  return randomElement(unmatchedIndices, rng);
}
