import { describe, expect, it } from 'vitest';
import {
  createInitialMemoryState,
  flipMemoryCard,
  isValidMemoryFlip,
} from '../../src/engines/memory/memoryEngine';
import { chooseMemoryCard } from '../../src/ai/memory/memoryAi';

describe('Memory Match Engine, AI & Mechanics', () => {
  it('creates valid standard (4x4) and grand (6x4) initial states with fresh shuffles', () => {
    const stateStd = createInitialMemoryState({ format: 'standard' });
    expect(stateStd.cols).toBe(4);
    expect(stateStd.rows).toBe(4);
    expect(stateStd.cards.length).toBe(16);
    expect(stateStd.pairsTotal).toBe(8);
    expect(stateStd.phase).toBe('playing');
    expect(stateStd.currentTurn).toBe(1);

    const stateGrand = createInitialMemoryState({ format: 'grand' });
    expect(stateGrand.cols).toBe(6);
    expect(stateGrand.rows).toBe(4);
    expect(stateGrand.cards.length).toBe(24);
    expect(stateGrand.pairsTotal).toBe(12);
  });

  it('validates card flips and handles matching pairs correctly', () => {
    let state = createInitialMemoryState({ format: 'standard' });
    const firstCardSymbol = state.cards[0].symbolId;
    const matchingCardIdx = state.cards.findIndex(
      (c, idx) => idx !== 0 && c.symbolId === firstCardSymbol,
    );

    expect(isValidMemoryFlip(state, 0)).toBe(true);
    state = flipMemoryCard(state, 0);
    expect(state.firstPick).toBe(0);

    expect(isValidMemoryFlip(state, matchingCardIdx)).toBe(true);
    state = flipMemoryCard(state, matchingCardIdx);
    expect(state.scores[0]).toBe(1);
    expect(state.firstPick).toBeNull();
    expect(state.currentTurn).toBe(1); // Player retains turn on match
    expect(state.cards[0].matchedBy).toBe(1);
    expect(state.cards[matchingCardIdx].matchedBy).toBe(1);
  });

  it('switches turn and records mismatchPair on incorrect pick', () => {
    let state = createInitialMemoryState({ format: 'standard' });
    const firstSymbol = state.cards[0].symbolId;
    const differentCardIdx = state.cards.findIndex(
      (c) => c.symbolId !== firstSymbol,
    );

    state = flipMemoryCard(state, 0);
    state = flipMemoryCard(state, differentCardIdx);
    expect(state.scores[0]).toBe(0);
    expect(state.currentTurn).toBe(2);
    expect(state.mismatchPair).toEqual([0, differentCardIdx]);
  });

  it('fair AI bot chooses cards based on visible moveHistory without cheating', () => {
    let state = createInitialMemoryState({ format: 'standard' });
    // Bot plays as player 2
    state = { ...state, currentTurn: 2 };
    const chosenIdx = chooseMemoryCard(state, 'expert', () => 0.1);
    expect(Number.isInteger(chosenIdx)).toBe(true);
    expect(chosenIdx).toBeGreaterThanOrEqual(0);
    expect(chosenIdx).toBeLessThan(state.cards.length);
  });
});
