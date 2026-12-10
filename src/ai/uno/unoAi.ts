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

export function chooseUnoBotMove(
  state: UnoGameState,
  botSeatIndex: number,
  difficulty: AiDifficulty,
): UnoBotDecision {
  const player = state.players[botSeatIndex];
  if (!player) return { action: 'draw' };

  const playableIds = getPlayableCardIds(state, botSeatIndex);
  const playableCards = player.hand.filter((c) => playableIds.has(c.id));

  if (playableCards.length === 0) {
    if (state.drawnPlayableCardId !== null) {
      return { action: 'keep_drawn' };
    }
    return { action: 'draw' };
  }

  // Easy AI plays a random legal card and occasionally forgets to call UNO
  if (difficulty === 'easy') {
    const randomCard = playableCards[Math.floor(Math.random() * playableCards.length)];
    const chosenWildColor = UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)];
    const remainingWithoutCard = player.hand.filter((c) => c.id !== randomCard.id);
    const shouldCallUno = remainingWithoutCard.length === 1 && Math.random() < 0.6;
    return {
      action: 'play',
      cardId: randomCard.id,
      wildColor: randomCard.color === 'wild' ? chosenWildColor : undefined,
      shouldCallUno,
    };
  }

  // Evaluate next seat pressure to prioritize +2 / Wild+4 / Skip / Reverse strategically
  const playerCount = state.players.length;
  const nextSeatIndex =
    (((botSeatIndex + state.direction) % playerCount) + playerCount) % playerCount;
  const nextOpponentLow = (state.players[nextSeatIndex]?.hand.length ?? 7) <= 3;

  const scored = playableCards.map((card) => {
    let score = getCardPoints(card);
    const remainingWithout = player.hand.filter((c) => c.id !== card.id);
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

    // Never leave Wild+4 stuck as last card if we want clean finishes—actually finishing with Wild+4 is legal too,
    // so if playing down to 0 cards, anything wins!
    if (remainingWithout.length === 0) {
      score += 500;
    }

    // Medium adds slight randomness
    if (difficulty === 'medium') {
      score += Math.random() * 14 - 7;
    }

    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0].card;
  const remainingAfter = player.hand.filter((c) => c.id !== best.id);
  const chosenWildColor = pickDominantUnoColor(remainingAfter);
  const callProb =
    difficulty === 'medium' ? 0.84 : 1;
  const shouldCallUno = remainingAfter.length === 1 && Math.random() < callProb;

  return {
    action: 'play',
    cardId: best.id,
    wildColor: best.color === 'wild' ? chosenWildColor : undefined,
    shouldCallUno,
  };
}
