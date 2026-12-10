import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Check, RotateCcw, RotateCw, Sparkles } from 'lucide-react';
import {
  UNO_COLORS,
  UNO_COLOR_META,
  getPlayableCardIds,
  type UnoCard,
  type UnoColor,
  type UnoGameState,
  type UnoLastAction,
  type UnoPlayer,
} from '../../engines/uno/unoEngine';
import { UnoCardBack, UnoCardView } from './UnoCardView';

interface UnoBoardProps {
  gameState: UnoGameState;
  viewerSeatIndex: number;
  interactive: boolean;
  onPlayCard: (cardId: string, chosenColor?: UnoColor) => void;
  onDrawCard: () => void;
  onKeepDrawnCard: () => void;
  onShoutUno: () => void;
  onCatchUno: (targetSeatIndex: number) => void;
}

interface FlyingUnoCard {
  id: string;
  actionSeq: number;
  kind: 'play' | 'draw';
  card: UnoCard | null;
  actorSeatIndex: number;
  actorName: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  fromScale: number;
  toScale: number;
  fromRotate: number;
  delaySec: number;
  durationSec: number;
  badgeText?: string;
}

const SEAT_DOT_COLORS = ['bg-rose-500', 'bg-sky-500', 'bg-emerald-500', 'bg-amber-500'] as const;

function getCleanPlayerName(name: string): string {
  return name.replace(/\s+Bot$/i, '').trim() || name;
}

function OpponentSeatBadge({
  player,
  isCurrentTurn,
  isRecentActor = false,
  recentBadgeText = null,
  isVulnerable,
  onCatch,
  vertical = false,
  compact = false,
}: {
  player: UnoPlayer;
  isCurrentTurn: boolean;
  isRecentActor?: boolean;
  recentBadgeText?: string | null;
  isVulnerable: boolean;
  onCatch: (() => void) | null;
  vertical?: boolean;
  compact?: boolean;
}) {
  const miniCount = Math.min(compact ? 4 : 5, player.hand.length);
  const cleanName = getCleanPlayerName(player.name);
  const seatDot = SEAT_DOT_COLORS[player.index % SEAT_DOT_COLORS.length];

  return (
    <div
      data-uno-seat={player.index}
      className={`relative flex ${
        compact
          ? 'flex-col w-full min-w-0 px-1.5 py-1 gap-0.5 rounded-xl'
          : vertical
            ? 'flex-col min-w-[88px] max-w-[108px] px-2.5 py-1.5 gap-1 rounded-2xl'
            : 'flex-col sm:flex-row sm:gap-2.5 px-2.5 py-1.5 gap-1 rounded-2xl'
      } items-center border transition-all duration-200 ${
        isRecentActor
          ? 'bg-cyan-50 dark:bg-cyan-950/90 border-cyan-400 ring-2 ring-cyan-400/75 shadow-lg shadow-cyan-500/20 scale-[1.03]'
          : isCurrentTurn
            ? 'bg-amber-50 dark:bg-amber-950/90 border-amber-400 ring-2 ring-amber-400/60 shadow-md shadow-amber-500/15'
            : 'bg-white/96 dark:bg-[#13233b]/95 border-slate-200/90 dark:border-white/15 shadow-sm'
      }`}
    >
      {recentBadgeText && (
        <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-10 px-1.5 py-[1px] rounded-full bg-slate-900 dark:bg-cyan-400 text-white dark:text-slate-950 text-[9px] font-black tracking-wide whitespace-nowrap shadow-md">
          {recentBadgeText}
        </span>
      )}

      <div className="flex items-center justify-center gap-1 min-w-0 max-w-full">
        <span className={`w-2 h-2 rounded-full shrink-0 ${seatDot}`} />
        <span
          className={`text-[11px] font-extrabold text-slate-900 dark:text-white truncate ${
            compact ? 'max-w-[54px]' : 'max-w-[78px] sm:max-w-[110px]'
          }`}
        >
          {cleanName}
        </span>
        {player.isBot && (
          <span className="px-1 py-[1px] rounded bg-indigo-500/15 dark:bg-cyan-500/20 text-indigo-700 dark:text-cyan-300 text-[8px] font-black tracking-wider shrink-0">
            BOT
          </span>
        )}
      </div>

      {/* Clear Card Count Badge + Mini Fanned UNO Stack */}
      <div className={`flex ${vertical || compact ? 'flex-col' : 'flex-row'} items-center ${compact ? 'gap-1' : 'gap-1.5'}`}>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums border shrink-0 ${
            player.hand.length === 1
              ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
              : isCurrentTurn
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-100 dark:bg-white/12 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-white/15'
          }`}
        >
          <span>{player.hand.length}</span>
          <span className="text-[9px] font-bold opacity-90">
            {player.hand.length === 1 && player.unoCalled
              ? 'UNO!'
              : player.hand.length === 1
                ? 'card'
                : 'cards'}
          </span>
        </span>

        <div className="flex items-center -space-x-2 py-0.5">
          {Array.from({ length: miniCount }).map((_, idx) => {
            const mid = (miniCount - 1) / 2;
            const tilt = (idx - mid) * 5;
            return (
              <div
                key={idx}
                style={{ transform: `rotate(${tilt}deg)` }}
                className="w-4 h-6 rounded-[4px] p-[1.5px] bg-white shadow-xs ring-1 ring-slate-900/15"
              >
                <div className="w-full h-full rounded-[2.5px] bg-slate-900 flex items-center justify-center overflow-hidden">
                  <div className="w-[82%] h-[58%] rounded-full bg-[#e21820] -rotate-24 border border-amber-300/70" />
                </div>
              </div>
            );
          })}
          {player.hand.length > miniCount && (
            <span className="pl-2.5 text-[9px] font-extrabold text-slate-600 dark:text-slate-300 tabular-nums">
              +{player.hand.length - miniCount}
            </span>
          )}
        </div>
      </div>

      {isVulnerable && onCatch && (
        <button
          type="button"
          onClick={onCatch}
          className="px-2 py-0.5 rounded-full bg-rose-500 hover:bg-rose-400 text-white text-[10px] font-extrabold shadow animate-bounce cursor-pointer"
        >
          Catch +2!
        </button>
      )}
    </div>
  );
}

export function UnoBoard({
  gameState,
  viewerSeatIndex,
  interactive,
  onPlayCard,
  onDrawCard,
  onKeepDrawnCard,
  onShoutUno,
  onCatchUno,
}: UnoBoardProps) {
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [flyingCards, setFlyingCards] = useState<FlyingUnoCard[]>([]);
  const [recentActor, setRecentActor] = useState<{
    seatIndex: number;
    label: string;
  } | null>(null);

  const shouldReduceMotion = useReducedMotion();
  const boardRef = useRef<HTMLDivElement | null>(null);
  const drawSlotRef = useRef<HTMLDivElement | null>(null);
  const discardSlotRef = useRef<HTMLDivElement | null>(null);
  const viewerDockRef = useRef<HTMLDivElement | null>(null);
  const prevLastActionRef = useRef<UnoLastAction | null>(gameState.lastAction);
  const actionSeqRef = useRef(0);
  const flightTimersRef = useRef<Map<string, number>>(new Map());
  const actorTimerRef = useRef<number | null>(null);
  const playersRef = useRef(gameState.players);
  playersRef.current = gameState.players;

  useEffect(() => {
    const flightTimers = flightTimersRef.current;
    return () => {
      for (const timerId of flightTimers.values()) {
        window.clearTimeout(timerId);
      }
      flightTimers.clear();
      if (actorTimerRef.current !== null) {
        window.clearTimeout(actorTimerRef.current);
        actorTimerRef.current = null;
      }
    };
  }, []);

  const playerCount = gameState.players.length;
  const bottomPlayer = gameState.players[viewerSeatIndex] ?? gameState.players[0];
  const relativeSeat = (offset: number) =>
    gameState.players[(viewerSeatIndex + offset) % playerCount];

  const topOpponent = playerCount === 2 ? relativeSeat(1) : relativeSeat(2);
  const leftOpponent = playerCount === 4 ? relativeSeat(1) : null;
  const rightOpponent = playerCount === 4 ? relativeSeat(3) : null;

  const topDiscard = gameState.discardPile[gameState.discardPile.length - 1];
  const prevDiscard =
    gameState.discardPile.length >= 2
      ? gameState.discardPile[gameState.discardPile.length - 2]
      : null;
  const isPlayFlightInAir = flyingCards.some((f) => f.kind === 'play');
  const visibleDiscardCard =
    isPlayFlightInAir && prevDiscard ? prevDiscard : topDiscard;

  const colorMeta = UNO_COLOR_META[gameState.activeColor];
  const playableIds = interactive
    ? getPlayableCardIds(gameState, viewerSeatIndex)
    : new Set<string>();
  const isViewerTurn =
    interactive && gameState.currentTurnIndex === viewerSeatIndex;
  const canDrawFromPile =
    isViewerTurn && gameState.drawnPlayableCardId === null;
  const canShoutUno =
    gameState.winnerIndex === null &&
    bottomPlayer.hand.length <= 2 &&
    !(bottomPlayer.hand.length === 2 && bottomPlayer.unoArmed) &&
    !(bottomPlayer.hand.length === 1 && bottomPlayer.unoCalled);

  useLayoutEffect(() => {
    const action = gameState.lastAction;
    if (!action || action === prevLastActionRef.current) {
      prevLastActionRef.current = action;
      return;
    }
    prevLastActionRef.current = action;

    const players = playersRef.current;
    const actor = players[action.playerIndex];
    if (!actor) return;

    actionSeqRef.current += 1;
    const seq = actionSeqRef.current;

    const badgeLabel =
      action.type === 'play'
        ? action.drawAmount > 0
          ? `Played +${action.drawAmount}`
          : 'Played'
        : action.type === 'draw'
          ? `Drew +${action.drawAmount}`
          : action.type === 'uno_shout'
            ? 'UNO!'
            : action.type === 'uno_catch'
              ? 'Caught!'
              : null;

    if (badgeLabel) {
      if (actorTimerRef.current !== null) {
        window.clearTimeout(actorTimerRef.current);
      }
      setRecentActor({ seatIndex: action.playerIndex, label: badgeLabel });
      actorTimerRef.current = window.setTimeout(() => {
        setRecentActor(null);
        actorTimerRef.current = null;
      }, 920);
    }

    if (shouldReduceMotion) {
      return;
    }

    const boardEl = boardRef.current;
    if (!boardEl) {
      return;
    }

    const boardRect = boardEl.getBoundingClientRect();

    const getCenter = (el: HTMLElement | null) => {
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      return {
        x: rect.left - boardRect.left + rect.width / 2,
        y: rect.top - boardRect.top + rect.height / 2,
      };
    };

    const getSeatCenter = (seatIdx: number) => {
      if (seatIdx === viewerSeatIndex) {
        const dockEl = viewerDockRef.current;
        if (!dockEl) return null;
        const rect = dockEl.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return null;
        return {
          x: rect.left - boardRect.left + rect.width / 2,
          y: rect.top - boardRect.top + Math.min(44, rect.height * 0.42),
        };
      }
      const candidates = boardEl.querySelectorAll<HTMLElement>(
        `[data-uno-seat="${seatIdx}"]`,
      );
      for (const el of candidates) {
        const pt = getCenter(el);
        if (pt) return pt;
      }
      return null;
    };

    const nextFlights: FlyingUnoCard[] = [];

    if (action.type === 'play' && action.card) {
      const fromPt = getSeatCenter(action.playerIndex);
      const toPt = getCenter(discardSlotRef.current);
      if (fromPt && toPt) {
        const dx = toPt.x - fromPt.x;
        const isViewer = action.playerIndex === viewerSeatIndex;
        nextFlights.push({
          id: `play-${seq}`,
          actionSeq: seq,
          kind: 'play',
          card: action.card,
          actorSeatIndex: action.playerIndex,
          actorName: getCleanPlayerName(actor.name),
          fromX: fromPt.x,
          fromY: fromPt.y,
          toX: toPt.x,
          toY: toPt.y,
          fromScale: isViewer ? 0.72 : 0.46,
          toScale: 1,
          fromRotate: Math.max(-14, Math.min(14, -dx * 0.04)),
          delaySec: 0,
          durationSec: isViewer ? 0.28 : 0.4,
        });
      }

      if (action.targetSeatIndex !== null && action.drawAmount > 0) {
        const drawPt = getCenter(drawSlotRef.current);
        const targetPt = getSeatCenter(action.targetSeatIndex);
        const targetPlayer = players[action.targetSeatIndex];
        if (drawPt && targetPt && targetPlayer) {
          const dx = targetPt.x - drawPt.x;
          nextFlights.push({
            id: `penalty-${seq}`,
            actionSeq: seq,
            kind: 'draw',
            card: null,
            actorSeatIndex: action.targetSeatIndex,
            actorName: getCleanPlayerName(targetPlayer.name),
            fromX: drawPt.x,
            fromY: drawPt.y,
            toX: targetPt.x,
            toY: targetPt.y,
            fromScale: 0.92,
            toScale: action.targetSeatIndex === viewerSeatIndex ? 0.68 : 0.44,
            fromRotate: Math.max(-10, Math.min(10, dx * 0.03)),
            delaySec: 0.14,
            durationSec: 0.34,
            badgeText: `+${action.drawAmount}`,
          });
        }
      }
    } else if (action.type === 'draw') {
      const drawPt = getCenter(drawSlotRef.current);
      const toPt = getSeatCenter(action.playerIndex);
      if (drawPt && toPt) {
        const dx = toPt.x - drawPt.x;
        const isViewer = action.playerIndex === viewerSeatIndex;
        nextFlights.push({
          id: `draw-${seq}`,
          actionSeq: seq,
          kind: 'draw',
          card: null,
          actorSeatIndex: action.playerIndex,
          actorName: getCleanPlayerName(actor.name),
          fromX: drawPt.x,
          fromY: drawPt.y,
          toX: toPt.x,
          toY: toPt.y,
          fromScale: 0.96,
          toScale: isViewer ? 0.7 : 0.45,
          fromRotate: Math.max(-10, Math.min(10, dx * 0.03)),
          delaySec: 0,
          durationSec: isViewer ? 0.26 : 0.35,
          badgeText: `+${action.drawAmount}`,
        });
      }
    }

    if (nextFlights.length > 0) {
      for (const timerId of flightTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      flightTimersRef.current.clear();

      setFlyingCards(nextFlights);
      for (const flight of nextFlights) {
        const totalMs = Math.round((flight.delaySec + flight.durationSec) * 1000) + 60;
        const timerId = window.setTimeout(() => {
          flightTimersRef.current.delete(flight.id);
          setFlyingCards((prev) => prev.filter((item) => item.id !== flight.id));
        }, totalMs);
        flightTimersRef.current.set(flight.id, timerId);
      }
    }
  }, [gameState.lastAction, shouldReduceMotion, viewerSeatIndex]);

  const handleCardClick = (card: UnoCard) => {
    if (!isViewerTurn || !playableIds.has(card.id)) return;
    if (card.color === 'wild') {
      setPendingWildCard(card);
      return;
    }
    onPlayCard(card.id);
  };

  return (
    <div
      ref={boardRef}
      className="relative w-full h-full flex flex-col justify-between gap-2 max-w-4xl mx-auto px-2 sm:px-4 py-1.5 select-none"
    >
      {/* Top Opponent Seat(s) — On mobile 4P, place all 3 opponents across top so center cards have full width */}
      <div className="flex flex-col items-center gap-1 shrink-0">
        {playerCount === 4 && leftOpponent && topOpponent && rightOpponent ? (
          <>
            <div className="grid grid-cols-3 gap-1.5 w-full sm:hidden">
              {[leftOpponent, topOpponent, rightOpponent].map((opp) => (
                <OpponentSeatBadge
                  key={opp.index}
                  player={opp}
                  compact
                  isCurrentTurn={
                    gameState.winnerIndex === null &&
                    gameState.currentTurnIndex === opp.index
                  }
                  isRecentActor={recentActor?.seatIndex === opp.index}
                  recentBadgeText={
                    recentActor?.seatIndex === opp.index ? recentActor.label : null
                  }
                  isVulnerable={gameState.vulnerableUnoSeatIndex === opp.index}
                  onCatch={
                    gameState.vulnerableUnoSeatIndex === opp.index
                      ? () => onCatchUno(opp.index)
                      : null
                  }
                />
              ))}
            </div>
            <div className="hidden sm:flex justify-center">
              <OpponentSeatBadge
                player={topOpponent}
                isCurrentTurn={
                  gameState.winnerIndex === null &&
                  gameState.currentTurnIndex === topOpponent.index
                }
                isRecentActor={recentActor?.seatIndex === topOpponent.index}
                recentBadgeText={
                  recentActor?.seatIndex === topOpponent.index ? recentActor.label : null
                }
                isVulnerable={gameState.vulnerableUnoSeatIndex === topOpponent.index}
                onCatch={
                  gameState.vulnerableUnoSeatIndex === topOpponent.index
                    ? () => onCatchUno(topOpponent.index)
                    : null
                }
              />
            </div>
          </>
        ) : (
          topOpponent && (
            <OpponentSeatBadge
              player={topOpponent}
              isCurrentTurn={
                gameState.winnerIndex === null &&
                gameState.currentTurnIndex === topOpponent.index
              }
              isRecentActor={recentActor?.seatIndex === topOpponent.index}
              recentBadgeText={
                recentActor?.seatIndex === topOpponent.index ? recentActor.label : null
              }
              isVulnerable={gameState.vulnerableUnoSeatIndex === topOpponent.index}
              onCatch={
                gameState.vulnerableUnoSeatIndex === topOpponent.index
                  ? () => onCatchUno(topOpponent.index)
                  : null
              }
            />
          )
        )}
      </div>

      {/* Middle Arena Felt: Left Seat + Center Piles + Right Seat */}
      <div className="flex-1 min-h-0 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left Seat (4P desktop/tablet only) */}
        {leftOpponent ? (
          <div className="hidden sm:block shrink-0">
            <OpponentSeatBadge
              player={leftOpponent}
              vertical
              isCurrentTurn={
                gameState.winnerIndex === null &&
                gameState.currentTurnIndex === leftOpponent.index
              }
              isRecentActor={recentActor?.seatIndex === leftOpponent.index}
              recentBadgeText={
                recentActor?.seatIndex === leftOpponent.index ? recentActor.label : null
              }
              isVulnerable={gameState.vulnerableUnoSeatIndex === leftOpponent.index}
              onCatch={
                gameState.vulnerableUnoSeatIndex === leftOpponent.index
                  ? () => onCatchUno(leftOpponent.index)
                  : null
              }
            />
          </div>
        ) : (
          <div className="hidden sm:block w-12" />
        )}

        {/* Center Classic Emerald Felt Table */}
        <div className="w-full flex-1 h-full min-h-[180px] max-h-[268px] rounded-[28px] sm:rounded-[36px] bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 dark:from-emerald-800 dark:via-emerald-900 dark:to-teal-950 border-[3px] border-emerald-300/65 dark:border-emerald-500/40 ring-1 ring-inset ring-white/20 shadow-[inset_0_2px_28px_rgba(0,0,0,0.28),0_16px_32px_-8px_rgba(15,23,42,0.24)] flex flex-col items-center justify-center gap-2.5 p-3 sm:p-4 relative overflow-hidden">
          {/* Active Color + Direction Indicator */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-white/30 bg-white/92 dark:bg-slate-950/75 text-slate-900 dark:text-white shadow-xs">
              <span className={`w-2.5 h-2.5 rounded-full ${colorMeta.dotClass}`} />
              Active: {colorMeta.label}
            </span>

            {playerCount === 4 ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/18 text-white border border-white/25 backdrop-blur-xs">
                {gameState.direction === 1 ? (
                  <RotateCw size={12} className="text-amber-300" />
                ) : (
                  <RotateCcw size={12} className="text-cyan-200" />
                )}
                {gameState.direction === 1 ? 'Clockwise' : 'Counter-CW'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/18 text-amber-100 border border-white/25 backdrop-blur-xs">
                2P: Reverse = Skip
              </span>
            )}
          </div>

          {/* Draw Pile + Discard Pile */}
          <div className="flex items-center justify-center gap-5 sm:gap-8">
            <div className="flex flex-col items-center gap-1">
              <div ref={drawSlotRef} className="inline-flex">
                <UnoCardBack
                  size="md"
                  countBadge={gameState.drawPile.length}
                  interactive={canDrawFromPile}
                  pulse={canDrawFromPile && playableIds.size === 0}
                  onClick={canDrawFromPile ? onDrawCard : undefined}
                />
              </div>
              <span className="text-[10px] font-semibold text-white/90 drop-shadow-xs">
                {canDrawFromPile
                  ? playableIds.size === 0
                    ? 'Tap to Draw'
                    : 'Draw 1'
                  : 'Draw Pile'}
              </span>
            </div>

            {visibleDiscardCard && (
              <div className="flex flex-col items-center gap-1">
                <div
                  ref={discardSlotRef}
                  className={`p-1 rounded-2xl ring-3 ${colorMeta.ringClass} transition-all bg-white/10`}
                >
                  <UnoCardView card={visibleDiscardCard} size="md" />
                </div>
                <span className="text-[10px] font-semibold text-white/90 drop-shadow-xs">
                  Discard
                </span>
              </div>
            )}
          </div>

          {/* Drawn Card Action OR UNO Callout Bar */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {isViewerTurn && gameState.drawnPlayableCardId && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const card = bottomPlayer.hand.find(
                      (c) => c.id === gameState.drawnPlayableCardId,
                    );
                    if (card) handleCardClick(card);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow cursor-pointer"
                >
                  <Sparkles size={13} />
                  Play Drawn Card
                </button>
                <button
                  type="button"
                  onClick={onKeepDrawnCard}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-white/20 hover:bg-white/30 text-white border border-white/35 cursor-pointer"
                >
                  <Check size={13} />
                  Keep &amp; Pass
                </button>
              </>
            )}

            {canShoutUno && (
              <button
                type="button"
                onClick={onShoutUno}
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black tracking-wide bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 text-white border-2 border-white shadow-lg animate-pulse cursor-pointer hover:scale-105 transition-transform"
              >
                <AlertCircle size={13} />
                SHOUT UNO!
              </button>
            )}

            {bottomPlayer.unoArmed && bottomPlayer.hand.length === 2 && (
              <span className="px-2.5 py-0.5 rounded-full bg-white/90 text-emerald-700 border border-emerald-400 text-[10px] font-bold shadow-xs">
                UNO Armed!
              </span>
            )}
          </div>
        </div>

        {/* Right Seat (4P desktop/tablet only) */}
        {rightOpponent ? (
          <div className="hidden sm:block shrink-0">
            <OpponentSeatBadge
              player={rightOpponent}
              vertical
              isCurrentTurn={
                gameState.winnerIndex === null &&
                gameState.currentTurnIndex === rightOpponent.index
              }
              isRecentActor={recentActor?.seatIndex === rightOpponent.index}
              recentBadgeText={
                recentActor?.seatIndex === rightOpponent.index ? recentActor.label : null
              }
              isVulnerable={gameState.vulnerableUnoSeatIndex === rightOpponent.index}
              onCatch={
                gameState.vulnerableUnoSeatIndex === rightOpponent.index
                  ? () => onCatchUno(rightOpponent.index)
                  : null
              }
            />
          </div>
        ) : (
          <div className="hidden sm:block w-12" />
        )}
      </div>

      {/* Viewer Playable Hand Dock */}
      <div
        ref={viewerDockRef}
        className={`shrink-0 rounded-2xl bg-white/92 dark:bg-[#122238]/90 border backdrop-blur-md px-3 py-2.5 shadow-lg transition-all duration-200 ${
          recentActor?.seatIndex === viewerSeatIndex
            ? 'border-cyan-400 ring-2 ring-cyan-400/50'
            : 'border-slate-200/90 dark:border-white/15'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {bottomPlayer.name}&apos;s Hand ({bottomPlayer.hand.length})
            </span>
            {bottomPlayer.hand.length === 1 && bottomPlayer.unoCalled && (
              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black shrink-0">
                UNO!
              </span>
            )}
          </div>
          <span
            className={`text-[11px] font-bold shrink-0 ${
              isViewerTurn
                ? playableIds.size > 0
                  ? 'text-emerald-600 dark:text-amber-300'
                  : 'text-amber-600 dark:text-amber-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {isViewerTurn
              ? playableIds.size > 0
                ? `${playableIds.size} playable card${playableIds.size === 1 ? '' : 's'}`
                : 'No match — Tap Draw Pile'
              : 'Waiting for turn...'}
          </span>
        </div>

        <div className="flex items-center -space-x-1 sm:space-x-1.5 overflow-x-auto pb-1.5 pt-3.5 px-1">
          {bottomPlayer.hand.map((card) => {
            const isPlayable = playableIds.has(card.id);
            const isDrawnHighlight = gameState.drawnPlayableCardId === card.id;
            return (
              <div key={card.id} className="shrink-0 hover:z-20">
                <UnoCardView
                  card={card}
                  size="sm"
                  playable={isPlayable}
                  dimmed={isViewerTurn && !isPlayable}
                  highlighted={isDrawnHighlight}
                  onClick={isPlayable ? () => handleCardClick(card) : undefined}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Wild Color Picker Modal */}
      {pendingWildCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose active UNO color"
          className="fixed inset-0 z-[70] bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#122238] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl space-y-4">
            <div className="text-center">
              <p className="text-base font-extrabold text-slate-900 dark:text-white">
                Choose Active Color
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Playing {pendingWildCard.value === 'wild4' ? 'Wild +4' : 'Wild'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {UNO_COLORS.map((c) => {
                const meta = UNO_COLOR_META[c];
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      const chosenCardId = pendingWildCard.id;
                      setPendingWildCard(null);
                      onPlayCard(chosenCardId, c);
                    }}
                    className={`py-3 rounded-xl font-extrabold text-sm bg-gradient-to-br ${meta.cardGradient} ${
                      c === 'yellow' ? 'text-slate-950' : 'text-white'
                    } border-2 border-white shadow-md hover:scale-[1.03] active:scale-95 transition-transform cursor-pointer`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setPendingWildCard(null)}
              className="w-full py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Animated Flying Card Layer (Shows exactly who played or drew each card) */}
      {flyingCards.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 overflow-visible"
        >
          {flyingCards.map((flight) => {
            const seatDot = SEAT_DOT_COLORS[flight.actorSeatIndex % SEAT_DOT_COLORS.length];
            return (
              <motion.div
                key={flight.id}
                initial={{
                  x: flight.fromX,
                  y: flight.fromY,
                  scale: flight.fromScale,
                  rotate: flight.fromRotate,
                  opacity: 0.92,
                }}
                animate={{
                  x: flight.toX,
                  y: flight.toY,
                  scale: flight.toScale,
                  rotate: 0,
                  opacity: 1,
                }}
                transition={{
                  delay: flight.delaySec,
                  duration: flight.durationSec,
                  ease: [0.22, 1, 0.36, 1],
                }}
                onAnimationComplete={() => {
                  const timerId = flightTimersRef.current.get(flight.id);
                  if (timerId !== undefined) {
                    window.clearTimeout(timerId);
                    flightTimersRef.current.delete(flight.id);
                  }
                  setFlyingCards((prev) => prev.filter((item) => item.id !== flight.id));
                }}
                className="absolute top-0 left-0 w-0 h-0 will-change-transform"
              >
                <div className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                  <div className="relative rounded-[14px] shadow-[0_16px_32px_rgba(15,23,42,0.42)]">
                    {flight.card ? (
                      <UnoCardView card={flight.card} size="md" />
                    ) : (
                      <UnoCardBack size="md" />
                    )}
                    {flight.badgeText && (
                      <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded-full bg-rose-600 text-white border-2 border-white text-[10px] font-black shadow-md tabular-nums">
                        {flight.badgeText}
                      </span>
                    )}
                  </div>
                  <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/90 text-white border border-white/25 text-[10px] font-extrabold whitespace-nowrap shadow-md">
                    <span className={`w-1.5 h-1.5 rounded-full ${seatDot}`} />
                    <span>{flight.actorName}</span>
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
