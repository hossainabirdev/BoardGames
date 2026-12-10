import type { AiDifficulty } from '../../shared/types/domain';
import {
  SNAKES_LADDERS_JUMP_MAP,
  type SnakesLaddersGameState,
} from '../../engines/snakesladders/snakesLaddersEngine';

/**
 * Computes a dice roll (1..6) for AI turns. On Easy bots are unbiased; on higher
 * difficulties bots have slight luck weighting when close to ladders or finishing.
 */
export function chooseSnakesLaddersBotRoll(
  state: SnakesLaddersGameState,
  difficulty: AiDifficulty,
): number {
  const player = state.players[state.currentTurnIndex];
  const randomRoll = () => Math.floor(Math.random() * 6) + 1;

  if (!player || difficulty === 'easy') {
    return randomRoll();
  }

  const luckyChance =
    difficulty === 'expert' ? 0.35 : difficulty === 'hard' ? 0.22 : 0.1;

  if (Math.random() > luckyChance) {
    return randomRoll();
  }

  // Evaluate candidate rolls and pick a favorable one (prefer exact win or ladder, avoid snakes)
  const candidates: Array<{ roll: number; score: number }> = [];
  for (let roll = 1; roll <= 6; roll += 1) {
    const next = player.position + roll;
    if (next > 100) {
      candidates.push({ roll, score: -15 });
      continue;
    }
    if (next === 100) {
      candidates.push({ roll, score: 120 });
      continue;
    }
    const jump = SNAKES_LADDERS_JUMP_MAP.get(next);
    if (jump?.kind === 'ladder') {
      candidates.push({ roll, score: 50 + (jump.to - jump.from) });
    } else if (jump?.kind === 'snake') {
      candidates.push({ roll, score: -40 - (jump.from - jump.to) });
    } else {
      candidates.push({ roll, score: roll + (roll === 6 ? 4 : 0) });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.roll ?? randomRoll();
}
