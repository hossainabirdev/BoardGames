import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Dices, Music, Pause, RotateCcw } from 'lucide-react';
import { chooseSnakesLaddersBotRoll } from '../../ai/snakesladders/snakesLaddersAi';
import { GamePauseModal } from '../../design-system/components/GamePauseModal';
import { MatchChatBox } from '../../design-system/components/MatchChatBox';
import { MatchPlayersBar } from '../../design-system/components/MatchPlayersBar';
import { MatchResultOverlay } from '../../design-system/components/MatchResultOverlay';
import type { LudoColor } from '../../engines/ludo/ludoEngine';
import {
  SNAKES_LADDERS_COLOR_STYLES,
  applySnakesLaddersRoll,
  createSnakesLaddersGame,
  type SnakesLaddersColor,
  type SnakesLaddersFormat,
  type SnakesLaddersGameState,
} from '../../engines/snakesladders/snakesLaddersEngine';
import type {
  RecordMatchInput,
  RecordMatchResult,
} from '../../offline/repositories/localRepository';
import { soundService } from '../../services/audio/soundService';
import { hapticService } from '../../services/haptics/hapticService';
import { pickUniqueBotIdentities } from '../../shared/constants/bots';
import { getAiBotWinReward } from '../../shared/constants/economy';
import type {
  AiDifficulty,
  BotIdentity,
  PlayerProfile,
} from '../../shared/types/domain';
import { LudoDice } from '../ludo/LudoDice';
import { SnakesLaddersBoard } from './SnakesLaddersBoard';

export interface SnakesLaddersMatchConfig {
  mode: 'offline_ai' | 'pass_and_play';
  format: SnakesLaddersFormat;
  aiDifficulty: AiDifficulty;
  botOpponents?: BotIdentity[];
}

interface SnakesLaddersGameScreenProps {
  config: SnakesLaddersMatchConfig;
  profile: PlayerProfile;
  musicEnabled?: boolean;
  onToggleMusic?: () => void;
  onRecordMatch: (input: RecordMatchInput) => Promise<RecordMatchResult>;
  onExit: () => void;
}

const TOKEN_ACCENT_HEX: Record<SnakesLaddersColor, string> = {
  rose: '#e11d48',
  sky: '#0284c7',
  amber: '#d97706',
  violet: '#7c3aed',
};

const DICE_COLOR_MAP: Record<SnakesLaddersColor, LudoColor> = {
  rose: 'red',
  sky: 'blue',
  amber: 'yellow',
  violet: 'purple',
};

function buildSetup(
  config: SnakesLaddersMatchConfig,
  humanName: string,
): { players: Array<{ name: string; isBot: boolean }>; bots: BotIdentity[] } {
  const count = config.format === '2p' ? 2 : config.format === '3p' ? 3 : 4;
  if (config.mode === 'offline_ai') {
    const bots =
      config.botOpponents && config.botOpponents.length >= count - 1
        ? config.botOpponents.slice(0, count - 1)
        : pickUniqueBotIdentities(count - 1);
    const players = [
      { name: humanName, isBot: false },
      ...bots.map((b) => ({ name: b.displayName, isBot: true })),
    ];
    return { players, bots };
  }

  const players = Array.from({ length: count }, (_, idx) => ({
    name: idx === 0 ? humanName : `Player ${idx + 1}`,
    isBot: false,
  }));
  return { players, bots: [] };
}

export function SnakesLaddersGameScreen({
  config,
  profile,
  musicEnabled,
  onToggleMusic,
  onRecordMatch,
  onExit,
}: SnakesLaddersGameScreenProps) {
  const [setupInfo, setSetupInfo] = useState(() =>
    buildSetup(config, profile.displayName),
  );
  const [gameState, setGameState] = useState<SnakesLaddersGameState>(() =>
    createSnakesLaddersGame(config.format, setupInfo.players),
  );
  const [displayPositions, setDisplayPositions] = useState<number[]>(() =>
    gameState.players.map((p) => p.position),
  );
  const [rolling, setRolling] = useState(false);
  const [animatingMove, setAnimatingMove] = useState(false);
  const [highlightSquare, setHighlightSquare] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [resultDismissed, setResultDismissed] = useState(false);
  const [newlyUnlockedIds, setNewlyUnlockedIds] = useState<string[]>([]);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const recordedRef = useRef(false);
  const animationTimersRef = useRef<number[]>([]);

  const clearAnimTimers = useCallback(() => {
    for (const t of animationTimersRef.current) {
      window.clearTimeout(t);
    }
    animationTimersRef.current = [];
  }, []);

  useEffect(() => () => clearAnimTimers(), [clearAnimTimers]);

  const activePlayer = gameState.players[gameState.currentTurnIndex];
  const canHumanRoll =
    gameState.winnerIndex === null &&
    !isPaused &&
    !rolling &&
    !animatingMove &&
    !activePlayer.isBot;

  const triggerRoll = useCallback(
    (explicitRoll?: number) => {
      if (rolling || animatingMove || gameState.winnerIndex !== null) return;

      soundService.playDiceRoll();
      hapticService.tap();
      setRolling(true);

      const rollTimer = window.setTimeout(() => {
        setRolling(false);
        const nextState = applySnakesLaddersRoll(gameState, explicitRoll);
        setGameState(nextState);

        const mv = nextState.lastMove;
        if (!mv) return;

        // Step-by-step hop animation then ladder climb / snake slide
        const steps: number[] = [];
        for (let sq = mv.from + 1; sq <= mv.landedSquare; sq += 1) {
          steps.push(sq);
        }
        if (steps.length === 0) {
          setDisplayPositions(nextState.players.map((p) => p.position));
          return;
        }

        setAnimatingMove(true);
        const stepDelay = 115;

        steps.forEach((sq, i) => {
          const t = window.setTimeout(() => {
            soundService.playTokenMove();
            setDisplayPositions((prev) =>
              prev.map((pos, idx) => (idx === mv.playerIndex ? sq : pos)),
            );
            setHighlightSquare(sq);
          }, i * stepDelay);
          animationTimersRef.current.push(t);
        });

        const afterHopsMs = steps.length * stepDelay + 120;
        const finishTimer = window.setTimeout(() => {
          if (mv.jump) {
            if (mv.jump.kind === 'ladder') {
              soundService.playCapture();
              hapticService.success();
            } else {
              soundService.playClick();
              hapticService.tap();
            }
          }
          setDisplayPositions(nextState.players.map((p) => p.position));
          setHighlightSquare(mv.to);
          const settleTimer = window.setTimeout(() => {
            setHighlightSquare(null);
            setAnimatingMove(false);
          }, 220);
          animationTimersRef.current.push(settleTimer);
        }, afterHopsMs);

        animationTimersRef.current.push(finishTimer);
      }, 340);

      animationTimersRef.current.push(rollTimer);
    },
    [animatingMove, gameState, rolling],
  );

  // AI turn trigger
  useEffect(() => {
    if (
      gameState.winnerIndex !== null ||
      isPaused ||
      rolling ||
      animatingMove ||
      !activePlayer?.isBot
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      const botRoll = chooseSnakesLaddersBotRoll(gameState, config.aiDifficulty);
      triggerRoll(botRoll);
    }, 520);

    return () => window.clearTimeout(timer);
  }, [
    activePlayer?.isBot,
    animatingMove,
    config.aiDifficulty,
    gameState,
    isPaused,
    rolling,
    triggerRoll,
  ]);

  // Persist finished match once animation completes
  useEffect(() => {
    if (gameState.winnerIndex === null || animatingMove || recordedRef.current) {
      return;
    }
    recordedRef.current = true;

    const didSeat0Win = gameState.winnerIndex === 0;
    const outcome: 'win' | 'loss' = didSeat0Win ? 'win' : 'loss';

    if (outcome === 'win' || config.mode === 'pass_and_play') {
      soundService.playVictory();
      hapticService.success();
    } else {
      soundService.playDefeat();
      hapticService.tap();
    }

    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const opponentName =
      gameState.players.length === 2
        ? gameState.players[1].name
        : `${gameState.players.length}P Table (${gameState.players
            .slice(1)
            .map((p) => p.name.replace(/\s+Bot$/i, ''))
            .join(', ')})`;

    void onRecordMatch({
      gameId: 'snakes_ladders',
      mode: config.mode,
      matchFormat: config.format,
      opponentName,
      opponentIsBot: config.mode === 'offline_ai',
      aiDifficulty:
        config.mode === 'offline_ai' ? config.aiDifficulty : undefined,
      outcome,
      durationSeconds,
      snakesLaddersClimbed: gameState.players[0]?.laddersClimbed ?? 0,
    }).then((res) => {
      setNewlyUnlockedIds(res.newlyUnlockedAchievementIds);
    });
  }, [
    animatingMove,
    config.aiDifficulty,
    config.format,
    config.mode,
    gameState.players,
    gameState.winnerIndex,
    onRecordMatch,
    startedAt,
  ]);

  const handleRematch = () => {
    clearAnimTimers();
    soundService.playClick();
    recordedRef.current = false;
    setRolling(false);
    setAnimatingMove(false);
    setHighlightSquare(null);
    setIsPaused(false);
    setResultDismissed(false);
    setNewlyUnlockedIds([]);
    const nextSetup = buildSetup(config, profile.displayName);
    setSetupInfo(nextSetup);
    const fresh = createSnakesLaddersGame(config.format, nextSetup.players);
    setGameState(fresh);
    setDisplayPositions(fresh.players.map((p) => p.position));
    setStartedAt(Date.now());
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape' && gameState.winnerIndex === null) {
        e.preventDefault();
        soundService.playClick();
        setIsPaused((prev) => !prev);
        return;
      }

      if ((e.key === ' ' || e.key === 'Enter') && canHumanRoll) {
        e.preventDefault();
        triggerRoll();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canHumanRoll, gameState.winnerIndex, triggerRoll]);

  const winnerPlayer =
    gameState.winnerIndex !== null ? gameState.players[gameState.winnerIndex] : null;
  const resultOutcome =
    winnerPlayer === null
      ? 'loss'
      : winnerPlayer.index === 0 || config.mode === 'pass_and_play'
        ? 'win'
        : 'loss';

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] w-full flex flex-col bg-[#f4f7f2] dark:bg-[#060b14] text-slate-900 dark:text-slate-100 overflow-hidden pt-safe pb-safe">
      {/* Header */}
      <header className="h-12 shrink-0 px-3 sm:px-6 border-b border-slate-200/80 dark:border-emerald-500/20 bg-white/95 dark:bg-[#09121e]/95 backdrop-blur-md shadow-xs flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="min-h-[38px] px-2.5 -ml-1 inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft size={16} />
          <span>Exit</span>
        </button>

        <div className="text-center min-w-0">
          <p className="text-sm font-bold tracking-tight truncate">
            Snakes &amp; Ladders · {config.format.toUpperCase()}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {config.mode === 'offline_ai'
              ? `vs AI Bots (${config.aiDifficulty})`
              : 'Pass & Play Local'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleMusic && (
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onToggleMusic();
              }}
              aria-pressed={Boolean(musicEnabled)}
              aria-label={musicEnabled ? 'Turn background music off' : 'Turn background music on'}
              title={musicEnabled ? 'Music: On' : 'Music: Off'}
              className={`min-h-[38px] min-w-[38px] px-2 inline-flex items-center justify-center gap-1 rounded-xl text-xs font-semibold ${
                musicEnabled
                  ? 'text-emerald-600 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30'
                  : 'text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700'
              } hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition-colors cursor-pointer`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Music size={15} />
                {!musicEnabled && (
                  <span
                    aria-hidden="true"
                    className="absolute w-4 h-[1.75px] bg-current rotate-45 rounded-full"
                  />
                )}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              setIsPaused(true);
            }}
            disabled={gameState.winnerIndex !== null}
            aria-label="Pause Snakes & Ladders match"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 bg-slate-50/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-35 cursor-pointer"
          >
            <Pause size={16} />
          </button>
          <button
            type="button"
            onClick={handleRematch}
            aria-label="Restart Snakes & Ladders match"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 bg-slate-50/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </header>

      {/* Player Nameplates */}
      <div className="shrink-0 py-1.5 bg-white/80 dark:bg-[#09121e]/85 border-b border-slate-200/70 dark:border-emerald-500/15">
        <MatchPlayersBar
          players={gameState.players.map((p, idx) => {
            const isActive =
              gameState.winnerIndex === null && gameState.currentTurnIndex === idx;
            const botIdentity = idx > 0 ? setupInfo.bots[idx - 1] : undefined;
            const sq = displayPositions[idx] ?? p.position;
            return {
              id: p.index,
              name: p.name,
              avatarKey:
                botIdentity?.avatarKey ??
                (idx === 0 ? profile.avatarKey : 'emerald_dice'),
              countryCode:
                idx === 0 && !p.isBot ? profile.countryCode : botIdentity?.countryCode,
              isBot: p.isBot,
              isActiveTurn: isActive,
              accentHex: TOKEN_ACCENT_HEX[p.color],
              subtitle: sq === 0 ? 'Start Dock' : `Square ${sq}/100`,
            };
          })}
        />
      </div>

      {/* Board Area */}
      <div className="flex-1 min-h-0 flex items-center justify-center px-3 py-1.5 overflow-hidden">
        <div className="w-[min(92vw,54dvh)] sm:w-[min(80vw,58dvh)] max-w-[470px]">
          <SnakesLaddersBoard
            gameState={gameState}
            displayPositions={displayPositions}
            highlightSquare={highlightSquare}
          />
        </div>
      </div>

      {/* Bottom Dice & Status Dock */}
      <div className="shrink-0 max-w-xl w-full mx-auto px-3 pt-1 pb-2.5">
        <div className="rounded-2xl bg-white/95 dark:bg-[#0d1726]/95 backdrop-blur-md border border-slate-200/90 dark:border-emerald-500/25 px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-sm">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  SNAKES_LADDERS_COLOR_STYLES[activePlayer.color].badgeBg
                }`}
              >
                {activePlayer.name.replace(/\s+Bot$/i, '')}
              </span>
              {gameState.consecutiveSixes > 0 && (
                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-300">
                  Bonus 6 ×{gameState.consecutiveSixes}
                </span>
              )}
            </div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200 line-clamp-2">
              {gameState.statusText}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <LudoDice
              value={gameState.lastDiceValue}
              rolling={rolling}
              canRoll={canHumanRoll}
              activeColor={DICE_COLOR_MAP[activePlayer.color]}
              onRoll={() => triggerRoll()}
            />
            {canHumanRoll && (
              <button
                type="button"
                onClick={() => triggerRoll()}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-b from-emerald-500 to-emerald-600 text-white border border-emerald-700 border-b-[3px] border-b-emerald-900 shadow-sm hover:from-emerald-400 hover:to-emerald-600 active:translate-y-[1px] cursor-pointer"
              >
                <Dices size={15} />
                Roll
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Result Overlay */}
      {winnerPlayer && !animatingMove && (
        <MatchResultOverlay
          titleId="snakes-ladders-result-title"
          outcome={resultOutcome}
          isVictory={resultOutcome === 'win'}
          gameId="snakes_ladders"
          subtitleBadge={
            resultOutcome === 'win' ? 'Square 100 Reached' : 'Match Complete'
          }
          heading={`${winnerPlayer.name.replace(/\s+Bot$/i, '')} Wins!`}
          detail={
            resultOutcome === 'win'
              ? `Reached Square 100 after ${winnerPlayer.turnsTaken} turns and ${winnerPlayer.laddersClimbed} ladder climbs.`
              : `${winnerPlayer.name.replace(/\s+Bot$/i, '')} hit Square 100 first.`
          }
          rewardCoins={
            config.mode === 'offline_ai' && winnerPlayer.index === 0
              ? getAiBotWinReward(config.aiDifficulty)
              : undefined
          }
          stats={[
            { label: 'Ladders Climbed', value: gameState.players[0].laddersClimbed },
            { label: 'Snakes Bitten', value: gameState.players[0].snakesBitten },
            { label: 'Total Turns', value: gameState.turnCount },
          ]}
          newlyUnlockedIds={newlyUnlockedIds}
          dismissed={resultDismissed}
          onDismiss={() => setResultDismissed(true)}
          onRestore={() => setResultDismissed(false)}
          onExit={onExit}
          onRematch={handleRematch}
        />
      )}

      <GamePauseModal
        isOpen={isPaused && gameState.winnerIndex === null}
        gameId="snakes_ladders"
        matchSubtitle={`Snakes & Ladders · ${config.format.toUpperCase()} · ${
          config.mode === 'offline_ai'
            ? `vs AI (${config.aiDifficulty})`
            : 'Pass & Play'
        }`}
        onResume={() => setIsPaused(false)}
        onRestart={handleRematch}
        onExit={onExit}
      />

      {gameState.winnerIndex === null && !isPaused && (
        <MatchChatBox
          resetKey={startedAt}
          currentUserId={profile.playerId}
          currentUserName={
            config.mode === 'pass_and_play'
              ? activePlayer.name
              : profile.displayName
          }
          currentAvatarKey={profile.avatarKey}
          positionClass="bottom-[82px] right-3 sm:bottom-5 sm:right-5"
        />
      )}
    </div>
  );
}
