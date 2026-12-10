import {
  detectTicTacToeWin,
  getLegalTicTacToeCells,
  isTicTacToeBoardFull,
  type TicTacToeMark,
} from '../../engines/tictactoe/tictactoeEngine';
import type { AiDifficulty } from '../../shared/types/domain';

function findImmediateWinningCell(
  board: readonly TicTacToeMark[],
  mark: 1 | 2,
): number | null {
  const open = getLegalTicTacToeCells(board);
  for (const cell of open) {
    const copy = [...board];
    copy[cell] = mark;
    if (detectTicTacToeWin(copy)?.winner === mark) {
      return cell;
    }
  }
  return null;
}

function minimaxScore(
  board: TicTacToeMark[],
  turn: 1 | 2,
  aiMark: 1 | 2,
  depth: number,
  alpha: number,
  beta: number,
): number {
  const win = detectTicTacToeWin(board);
  if (win) {
    return win.winner === aiMark ? 100 - depth : -100 + depth;
  }
  if (isTicTacToeBoardFull(board)) {
    return 0;
  }

  const open = getLegalTicTacToeCells(board);
  const opp: 1 | 2 = aiMark === 1 ? 2 : 1;

  if (turn === aiMark) {
    let best = -Infinity;
    for (const cell of open) {
      board[cell] = turn;
      const val = minimaxScore(board, opp, aiMark, depth + 1, alpha, beta);
      board[cell] = 0;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  let best = Infinity;
  for (const cell of open) {
    board[cell] = turn;
    const val = minimaxScore(board, aiMark, aiMark, depth + 1, alpha, beta);
    board[cell] = 0;
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (alpha >= beta) break;
  }
  return best;
}

function pickOptimalMinimaxCells(
  board: readonly TicTacToeMark[],
  aiMark: 1 | 2,
): number[] {
  const open = getLegalTicTacToeCells(board);
  const opp: 1 | 2 = aiMark === 1 ? 2 : 1;
  const copy = [...board];

  let bestVal = -Infinity;
  let bestCells: number[] = [];

  for (const cell of open) {
    copy[cell] = aiMark;
    const score = minimaxScore(copy, opp, aiMark, 0, -Infinity, Infinity);
    copy[cell] = 0;
    if (score > bestVal) {
      bestVal = score;
      bestCells = [cell];
    } else if (score === bestVal) {
      bestCells.push(cell);
    }
  }

  return bestCells;
}

export function chooseTicTacToeCell(
  board: readonly TicTacToeMark[],
  aiMark: 1 | 2,
  difficulty: AiDifficulty,
  rng: () => number = Math.random,
): number {
  const legal = getLegalTicTacToeCells(board);
  if (legal.length === 0) {
    throw new Error('No legal Tic-Tac-Toe squares remaining.');
  }
  if (legal.length === 1) return legal[0];

  const opponent: 1 | 2 = aiMark === 1 ? 2 : 1;
  const immediateWin = findImmediateWinningCell(board, aiMark);
  const immediateBlock = findImmediateWinningCell(board, opponent);

  if (difficulty === 'easy') {
    if (immediateWin !== null && rng() < 0.45) return immediateWin;
    if (immediateBlock !== null && rng() < 0.3) return immediateBlock;
    return legal[Math.floor(rng() * legal.length)];
  }

  // Medium, Hard, and Expert always seize immediate wins and block immediate 3-in-a-row threats
  if (immediateWin !== null) return immediateWin;
  if (immediateBlock !== null) return immediateBlock;

  if (difficulty === 'medium') {
    if (rng() < 0.45) {
      const optimal = pickOptimalMinimaxCells(board, aiMark);
      return optimal[Math.floor(rng() * optimal.length)];
    }
    return legal[Math.floor(rng() * legal.length)];
  }

  if (difficulty === 'hard') {
    if (rng() < 0.82) {
      const optimal = pickOptimalMinimaxCells(board, aiMark);
      return optimal[Math.floor(rng() * optimal.length)];
    }
    return legal[Math.floor(rng() * legal.length)];
  }

  // Expert: fast opening shortcut on completely empty board, exact Minimax otherwise (unbeatable)
  if (legal.length === 9) {
    const openings = [0, 2, 4, 6, 8];
    return openings[Math.floor(rng() * openings.length)];
  }
  const optimal = pickOptimalMinimaxCells(board, aiMark);
  return optimal[Math.floor(rng() * optimal.length)];
}
