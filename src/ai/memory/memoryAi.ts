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
    memoryWindow: 6,
    recallAccuracy: 0.68,
    smartProbeChance: 0.55,
  },
  medium: {
    memoryWindow: 14,
    recallAccuracy: 0.90,
    smartProbeChance: 0.85,
  },
  hard: {
    memoryWindow: 28,
    recallAccuracy: 0.99,
    smartProbeChance: 0.99,
  },
  expert: {
    memoryWindow: Number.POSITIVE_INFINITY,
    recallAccuracy: 1,
    smartProbeChance: 1,
  },
};

function randomElement<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

/**
 * Super-smart, fair Memory Match bot that relies exclusively on visible `moveHistory`
 * (cards previously flipped during this match) with optimized exploration heuristics:
 * - On pick #1, immediately captures any known pair in memory.
 * - Prioritizes exploring strictly unseen cards over already-seen single cards.
 * - Never peeks at face-down unrevealed cards on the board.
 */
export function chooseMemoryCard(
  state: MemoryGameState,
  difficulty: AiDifficulty,
  rng: () => number = Math.random,
): number {
  const unmatchedIndices = state.cards
    .filter((card) => card.matchedBy === 0 && card.index !== state.firstPick)
    .map((card) => card.index);

  if (unmatchedIndices.length === 0) {
    throw new Error('No playable cards remain on the Memory Match board.');
  }

  const profile = MEMORY_AI_PROFILES[difficulty];
  const visibleSlice =
    profile.memoryWindow === Number.POSITIVE_INFINITY
      ? state.moveHistory
      : state.moveHistory.slice(-profile.memoryWindow);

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
  if (state.firstPick !== null) {
    const faceUpSymbol = state.cards[state.firstPick].symbolId;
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
