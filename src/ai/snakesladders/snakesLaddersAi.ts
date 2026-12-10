import type { AiDifficulty } from '../../shared/types/domain';
import type { SnakesLaddersGameState } from '../../engines/snakesladders/snakesLaddersEngine';

/**
 * Computes a fair, unbiased dice roll (1..6) for AI turns.
 * Bots never rig or weight dice rolls across any difficulty, offline or online.
 */
export function chooseSnakesLaddersBotRoll(
  _state: SnakesLaddersGameState,
  _difficulty: AiDifficulty,
  rng: () => number = Math.random,
): number {
  const roll = Math.floor(rng() * 6) + 1;
  return Math.max(1, Math.min(6, roll));
}
