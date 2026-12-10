import { useState } from 'react';
import { AlertCircle, Check, RotateCcw, RotateCw, Sparkles } from 'lucide-react';
import {
  UNO_COLORS,
  UNO_COLOR_META,
  getPlayableCardIds,
  type UnoCard,
  type UnoColor,
  type UnoGameState,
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

const SEAT_DOT_COLORS = ['bg-rose-500', 'bg-sky-500', 'bg-emerald-500', 'bg-amber-500'] as const;

function OpponentSeatBadge({
  player,
  isCurrentTurn,
  isVulnerable,
  onCatch,
  vertical = false,
  compact = false,
}: {
  player: UnoPlayer;
  isCurrentTurn: boolean;
  isVulnerable: boolean;
  onCatch: (() => void) | null;
  vertical?: boolean;
  compact?: boolean;
}) {
  const miniCount = Math.min(compact ? 4 : 5, player.hand.length);
  const cleanName = player.name.replace(/\s+Bot$/i, '').trim() || player.name;
  const seatDot = SEAT_DOT_COLORS[player.index % SEAT_DOT_COLORS.length];

  return (
    <div
      className={`flex ${
        compact
          ? 'flex-col w-full min-w-0 px-1.5 py-1 gap-0.5 rounded-xl'
          : vertical
            ? 'flex-col min-w-[88px] max-w-[108px] px-2.5 py-1.5 gap-1 rounded-2xl'
            : 'flex-col sm:flex-row sm:gap-2.5 px-2.5 py-1.5 gap-1 rounded-2xl'
      } items-center border backdrop-blur-md transition-all ${
        isCurrentTurn
          ? 'bg-amber-50/95 dark:bg-amber-500/20 border-amber-400 ring-2 ring-amber-400/60 shadow-md shadow-amber-500/15'
          : 'bg-white/94 dark:bg-[#13233b]/88 border-slate-200/90 dark:border-white/15 shadow-sm'
      }`}
    >
      <div className="flex items-center justify-center gap-1 min-w-0 max-w-full">
        <span className={`w-2 h-2 rounded-full shrink-0 ${seatDot} ${isCurrentTurn ? 'animate-ping' : ''}`} />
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

  const playerCount = gameState.players.length;
  const bottomPlayer = gameState.players[viewerSeatIndex] ?? gameState.players[0];
  const relativeSeat = (offset: number) =>
    gameState.players[(viewerSeatIndex + offset) % playerCount];

  const topOpponent = playerCount === 2 ? relativeSeat(1) : relativeSeat(2);
  const leftOpponent = playerCount === 4 ? relativeSeat(1) : null;
  const rightOpponent = playerCount === 4 ? relativeSeat(3) : null;

  const topDiscard = gameState.discardPile[gameState.discardPile.length - 1];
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

  const handleCardClick = (card: UnoCard) => {
    if (!isViewerTurn || !playableIds.has(card.id)) return;
    if (card.color === 'wild') {
      setPendingWildCard(card);
      return;
    }
    onPlayCard(card.id);
  };

  return (
    <div className="relative w-full h-full flex flex-col justify-between gap-2 max-w-4xl mx-auto px-2 sm:px-4 py-1.5 select-none">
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
              <UnoCardBack
                size="md"
                countBadge={gameState.drawPile.length}
                interactive={canDrawFromPile}
                pulse={canDrawFromPile && playableIds.size === 0}
                onClick={canDrawFromPile ? onDrawCard : undefined}
              />
              <span className="text-[10px] font-semibold text-white/90 drop-shadow-xs">
                {canDrawFromPile
                  ? playableIds.size === 0
                    ? 'Tap to Draw'
                    : 'Draw 1'
                  : 'Draw Pile'}
              </span>
            </div>

            {topDiscard && (
              <div className="flex flex-col items-center gap-1">
                <div
                  className={`p-1 rounded-2xl ring-3 ${colorMeta.ringClass} transition-all bg-white/10`}
                >
                  <UnoCardView card={topDiscard} size="md" />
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
      <div className="shrink-0 rounded-2xl bg-white/92 dark:bg-[#122238]/90 border border-slate-200/90 dark:border-white/15 backdrop-blur-md px-3 py-2.5 shadow-lg">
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
    </div>
  );
}
