import type { AiDifficulty } from '../../shared/types/domain';
import {
  UNO_COLORS,
  getCardPoints,
  getPlayableCardIds,
  type UnoCard,
  type UnoColor,
  type UnoGameState,
} from '../../engines/uno/unoEngine';

export type UnoBotDecision =
  | { action: 'play'; cardId: string; wildColor?: UnoColor; shouldCallUno: boolean }
  | { action: 'draw' }
  | { action: 'keep_drawn' };

export function pickDominantUnoColor(hand: readonly UnoCard[]): UnoColor {
  const counts: Record<UnoColor, number> = {
    red: 0,
    yellow: 0,
    green: 0,
    blue: 0,
  };

  for (const card of hand) {
    if (card.color !== 'wild') {
      counts[card.color] += 1;
    }
  }

  let bestColor: UnoColor = UNO_COLORS[0];
  let bestCount = -1;
  for (const color of UNO_COLORS) {
    if (counts[color] > bestCount) {
      bestCount = counts[color];
      bestColor = color;
    }
  }
  return bestColor;
}

export interface SanitizedUnoView {
  ownHand: readonly UnoCard[];
  playableCards: readonly UnoCard[];
  playerCount: number;
  direction: 1 | -1;
  drawnPlayableCardId: string | null;
  opponentHandCounts: readonly number[];
}

/**
 * Strips hidden draw pile cards and every other player's card faces so the UNO bot
 * only sees its own hand, the active turn rules, and public opponent card counts.
 */
export function sanitizeUnoStateForAi(
  state: UnoGameState,
  botSeatIndex: number,
): SanitizedUnoView | null {
  const player = state.players[botSeatIndex];
  if (!player) return null;

  const playableIds = getPlayableCardIds(state, botSeatIndex);
  const ownHand = player.hand.map((c) => ({ ...c }));
  const playableCards = ownHand.filter((c) => playableIds.has(c.id));

  return {
    ownHand,
    playableCards,
    playerCount: state.players.length,
    direction: state.direction,
    drawnPlayableCardId: state.drawnPlayableCardId,
    opponentHandCounts: state.players.map((p) => p.hand.length),
  };
}

export function chooseUnoBotMove(
  state: UnoGameState,
  botSeatIndex: number,
  difficulty: AiDifficulty,
): UnoBotDecision {
  const view = sanitizeUnoStateForAi(state, botSeatIndex);
  if (!view) return { action: 'draw' };

  const { ownHand, playableCards, playerCount, direction, drawnPlayableCardId, opponentHandCounts } = view;

  if (playableCards.length === 0) {
    if (drawnPlayableCardId !== null) {
      return { action: 'keep_drawn' };
    }
    return { action: 'draw' };
  }

  // Easy AI plays a random legal card and occasionally forgets to call UNO
  if (difficulty === 'easy') {
    const randomCard = playableCards[Math.floor(Math.random() * playableCards.length)];
    const chosenWildColor = UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)];
    const remainingWithoutCard = ownHand.filter((c) => c.id !== randomCard.id);
    const shouldCallUno = remainingWithoutCard.length === 1 && Math.random() < 0.6;
    return {
      action: 'play',
      cardId: randomCard.id,
      wildColor: randomCard.color === 'wild' ? chosenWildColor : undefined,
      shouldCallUno,
    };
  }

  // Evaluate next seat pressure using ONLY public card counts (never opponent hidden cards)
  const nextSeatIndex =
    (((botSeatIndex + direction) % playerCount) + playerCount) % playerCount;
  const nextOpponentLow = (opponentHandCounts[nextSeatIndex] ?? 7) <= 3;
  const usesTacticalDefense = difficulty === 'hard' || difficulty === 'expert';

  const scored = playableCards.map((card) => {
    let score = getCardPoints(card);
    const remainingWithout = ownHand.filter((c) => c.id !== card.id);
    const matchesSameColorCount =
      card.color === 'wild'
        ? 0
        : remainingWithout.filter((c) => c.color === card.color).length;

    // Prefer keeping Wilds as safety valves unless winning or urgent
    if (card.color === 'wild') {
      score -= 18;
    } else {
      // Favor playing colors we have plenty of so we retain flexibility
      score += matchesSameColorCount * 4;
    }

    if (usesTacticalDefense) {
      if (nextOpponentLow) {
        if (card.value === 'draw2' || card.value === 'wild4') score += 45;
        if (card.value === 'skip') score += 32;
        if (card.value === 'reverse' && (playerCount === 2 || difficulty === 'expert')) {
          score += 28;
        }
      } else if (playerCount === 2 && (card.value === 'skip' || card.value === 'reverse')) {
        // In 2-player duel, Skip & Reverse give an immediate free extra turn!
        score += 22;
      }
    }

    if (remainingWithout.length === 0) {
      score += 500;
    }

    // Medium adds noticeable casual variation
    if (difficulty === 'medium') {
      score += Math.random() * 24 - 12;
    }

    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0].card;
  const remainingAfter = ownHand.filter((c) => c.id !== best.id);
  const chosenWildColor = pickDominantUnoColor(remainingAfter);
  const callProb =
    difficulty === 'medium' ? 0.8 : difficulty === 'hard' ? 0.96 : 1;
  const shouldCallUno = remainingAfter.length === 1 && Math.random() < callProb;

  return {
    action: 'play',
    cardId: best.id,
    wildColor: best.color === 'wild' ? chosenWildColor : undefined,
    shouldCallUno,
  };
}
