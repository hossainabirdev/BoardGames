import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pause, RotateCcw, Undo2 } from 'lucide-react';
import { chooseConnect4Column } from '../../ai/connect4/connect4Ai';
import { Button } from '../../design-system/components/Button';
import { GamePauseModal } from '../../design-system/components/GamePauseModal';
import { MatchChatBox } from '../../design-system/components/MatchChatBox';
import { MatchPlayersBar } from '../../design-system/components/MatchPlayersBar';
import { WinCelebration } from '../../design-system/components/WinCelebration';
import {
  createInitialConnect4State,
  dropConnect4Disc,
  undoConnect4Moves,
  type Connect4GameState,
  type Connect4PlayerSetup,
} from '../../engines/connect4/connect4Engine';
import type {
  RecordMatchInput,
  RecordMatchResult,
} from '../../offline/repositories/localRepository';
import { soundService } from '../../services/audio/soundService';
import { hapticService } from '../../services/haptics/hapticService';
import { ACHIEVEMENT_CATALOG } from '../../shared/constants/achievements';
import { pickRandomBotIdentity } from '../../shared/constants/bots';
import type { AiDifficulty, BotIdentity, PlayerProfile } from '../../shared/types/domain';
import { Connect4Board } from './Connect4Board';

export interface Connect4MatchConfig {
  mode: 'offline_ai' | 'pass_and_play';
  aiDifficulty: AiDifficulty;
  botOpponent?: BotIdentity;
}

interface Connect4GameScreenProps {
  config: Connect4MatchConfig;
  profile: PlayerProfile;
  onRecordMatch: (input: RecordMatchInput) => Promise<RecordMatchResult>;
  onExit: () => void;
}

function buildPlayersSetup(
  config: Connect4MatchConfig,
  humanName: string,
): [Connect4PlayerSetup, Connect4PlayerSetup] {
  if (config.mode === 'offline_ai') {
    const bot = config.botOpponent ?? pickRandomBotIdentity();
    return [
      { name: humanName, isBot: false },
      {
        name: bot.displayName,
        isBot: true,
        botIdentity: bot,
        aiDifficulty: config.aiDifficulty,
      },
    ];
  }

  return [
    { name: humanName, isBot: false },
    { name: 'Player 2', isBot: false },
  ];
}

export function Connect4GameScreen({
  config,
  profile,
  onRecordMatch,
  onExit,
}: Connect4GameScreenProps) {
  const [gameState, setGameState] = useState<Connect4GameState>(() =>
    createInitialConnect4State(buildPlayersSetup(config, profile.displayName)),
  );
  const [aiThinking, setAiThinking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [newlyUnlockedIds, setNewlyUnlockedIds] = useState<string[]>([]);
  const recordedRef = useRef(false);

  const activePlayer = gameState.players[gameState.currentTurn - 1];
  const isHumanTurn =
    gameState.phase === 'playing' && !isPaused && !activePlayer.isBot && !aiThinking;

  const executeDrop = useCallback((col: number) => {
    setGameState((prev) => {
      if (prev.phase !== 'playing') return prev;
      const next = dropConnect4Disc(prev, col);
      const droppedMove = next.moveHistory[next.moveHistory.length - 1];
      soundService.playDiscDrop(droppedMove?.row ?? 5);
      hapticService.move();
      return next;
    });
  }, []);

  // AI Turn Execution
  useEffect(() => {
    if (gameState.phase !== 'playing' || !activePlayer.isBot || isPaused) return;

    setAiThinking(true);
    const timer = window.setTimeout(() => {
      try {
        const col = chooseConnect4Column(
          gameState.board,
          activePlayer.disc,
          activePlayer.aiDifficulty ?? config.aiDifficulty,
        );
        executeDrop(col);
      } finally {
        setAiThinking(false);
      }
    }, 340);

    return () => {
      window.clearTimeout(timer);
      setAiThinking(false);
    };
  }, [
    activePlayer.aiDifficulty,
    activePlayer.disc,
    activePlayer.isBot,
    config.aiDifficulty,
    executeDrop,
    gameState.board,
    gameState.phase,
    isPaused,
  ]);

  // Persist Match Completion Once
  useEffect(() => {
    if (gameState.phase !== 'finished' || recordedRef.current) return;
    recordedRef.current = true;

    const outcome: 'win' | 'loss' | 'draw' =
      gameState.winner === 1 ? 'win' : gameState.winner === 2 ? 'loss' : 'draw';

    if (outcome === 'win') {
      soundService.playVictory();
      hapticService.success();
    } else if (outcome === 'loss') {
      soundService.playDefeat();
    } else {
      soundService.playChime();
    }

    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - gameState.startedAt) / 1000),
    );

    void onRecordMatch({
      gameId: 'connect4',
      mode: config.mode,
      matchFormat: 'standard',
      opponentName: gameState.players[1].name,
      opponentIsBot: gameState.players[1].isBot,
      aiDifficulty:
        config.mode === 'offline_ai' ? config.aiDifficulty : undefined,
      outcome,
      durationSeconds,
    }).then((res) => {
      setNewlyUnlockedIds(res.newlyUnlockedAchievementIds);
    });
  }, [
    config.aiDifficulty,
    config.mode,
    gameState.phase,
    gameState.players,
    gameState.startedAt,
    gameState.winner,
    onRecordMatch,
  ]);

  const handleUndo = () => {
    if (aiThinking || gameState.phase !== 'playing' || gameState.moveHistory.length === 0) {
      return;
    }
    soundService.playClick();
    const plies = config.mode === 'offline_ai' ? 2 : 1;
    setGameState((prev) => undoConnect4Moves(prev, plies));
  };

  const handleRematch = () => {
    soundService.playClick();
    recordedRef.current = false;
    setIsPaused(false);
    setNewlyUnlockedIds([]);
    setGameState(
      createInitialConnect4State(buildPlayersSetup(config, profile.displayName)),
    );
  };

  const redDiscCount = gameState.moveHistory.filter((m) => m.player === 1).length;
  const goldDiscCount = gameState.moveHistory.filter((m) => m.player === 2).length;
  const lastMove =
    gameState.moveHistory.length > 0
      ? gameState.moveHistory[gameState.moveHistory.length - 1]
      : null;

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] w-full flex flex-col bg-[#f5f7fb] dark:bg-[#080e1a] text-slate-900 dark:text-slate-100 overflow-hidden pt-safe pb-safe">
      {/* Compact Header */}
      <header className="h-12 shrink-0 px-3 sm:px-6 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#0d1424]/95 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="min-h-[40px] px-2.5 -ml-1 inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={16} />
          <span>Exit</span>
        </button>

        <div className="text-center min-w-0">
          <p className="text-sm font-bold truncate">
            Connect 4 · {config.mode === 'offline_ai' ? `vs AI (${config.aiDifficulty})` : '2P Local'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {aiThinking
              ? `${activePlayer.name.replace(/\s+Bot$/i, '')} thinking...`
              : `${activePlayer.name.replace(/\s+Bot$/i, '')}'s turn`}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={
              aiThinking ||
              isPaused ||
              gameState.phase !== 'playing' ||
              gameState.moveHistory.length === 0
            }
            aria-label="Undo last move"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              setIsPaused(true);
            }}
            disabled={gameState.phase === 'finished'}
            aria-label="Pause Connect 4 match"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Pause size={16} />
          </button>
          <button
            type="button"
            onClick={handleRematch}
            aria-label="Restart Connect 4 match"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </header>

      {/* Stable Symmetric Player VS Player Nameplates */}
      <div className="shrink-0 py-2 bg-white/70 dark:bg-[#0d1424]/70 border-b border-slate-200/70 dark:border-slate-800/70">
        <MatchPlayersBar
          players={gameState.players.map((p) => {
            const isActive =
              gameState.phase === 'playing' && gameState.currentTurn === p.disc;
            const count = p.disc === 1 ? redDiscCount : goldDiscCount;
            return {
              id: p.seatIndex,
              name: p.name,
              avatarKey: p.botIdentity?.avatarKey ?? (p.seatIndex === 0 ? profile.avatarKey : 'golden_queen'),
              countryCode: p.seatIndex === 0 && !p.isBot ? profile.countryCode : undefined,
              isBot: p.isBot,
              isActiveTurn: isActive,
              accentHex: p.disc === 1 ? '#e11d48' : '#f59e0b',
              subtitle: `${count} disc${count === 1 ? '' : 's'} · ${isActive ? 'Your Turn' : 'Waiting'}`,
            };
          })}
        />
      </div>

      {/* Auto-Fit Vertical Connect 4 Rack */}
      <div className="flex-1 min-h-0 flex items-center justify-center px-3 py-1">
        <div className="w-[min(95vw,66dvh)] sm:w-[min(86vw,70dvh)] max-w-[540px]">
          <Connect4Board
            board={gameState.board}
            currentTurn={gameState.currentTurn}
            winningCells={gameState.winningCells}
            lastMove={lastMove}
            interactive={isHumanTurn}
            onDropColumn={executeDrop}
          />
        </div>
      </div>

      {/* Bottom Turn Status Bar */}
      <div className="shrink-0 max-w-xl w-full mx-auto px-3 pt-1 pb-2.5">
        <div className="rounded-2xl bg-white/95 dark:bg-[#0d1424]/95 border border-slate-200/85 dark:border-slate-800/85 px-4 py-2.5 flex items-center justify-between gap-3 shadow-xs">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
            {gameState.lastActionSummary}
          </p>
          <span className="text-[11px] font-mono font-semibold text-slate-500 tabular-nums whitespace-nowrap shrink-0">
            Turn {gameState.turnCount}
          </span>
        </div>
      </div>

      {/* Match Result Overlay */}
      {gameState.phase === 'finished' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect4-result-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        >
          <div className="max-w-sm w-full rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 p-6 text-center shadow-2xl space-y-5">
            <WinCelebration
              isVictory={
                gameState.winner === 1 ||
                (config.mode === 'pass_and_play' && gameState.winner !== 'draw')
              }
              subtitleBadge={gameState.winner === 1 ? 'Four In A Row' : undefined}
            />

            <div>
              <h2 id="connect4-result-title" className="text-2xl font-bold">
                {gameState.winner === 'draw'
                  ? 'Match Draw!'
                  : `${gameState.players[gameState.winner! - 1].name.replace(/\s+Bot$/i, '')} Wins!`}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {gameState.winner === 'draw'
                  ? 'All 42 slots filled with no 4-in-a-row.'
                  : 'Connected four discs in a row.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-left p-3 rounded-xl bg-slate-100 dark:bg-slate-900/70 text-xs tabular-nums">
              <div>
                <p className="text-slate-500">Total Discs</p>
                <p className="font-bold text-sm">{gameState.moveHistory.length}</p>
              </div>
              <div>
                <p className="text-slate-500">Mode</p>
                <p className="font-bold text-sm capitalize">
                  {config.mode === 'offline_ai' ? config.aiDifficulty : '2P Local'}
                </p>
              </div>
            </div>

            {newlyUnlockedIds.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 text-left">
                <p className="font-semibold">
                  Achievement{newlyUnlockedIds.length > 1 ? 's' : ''} Unlocked:
                </p>
                <ul className="mt-1 list-disc list-inside">
                  {newlyUnlockedIds.map((id) => (
                    <li key={id}>
                      {ACHIEVEMENT_CATALOG.find((a) => a.id === id)?.title ?? id}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={onExit}>
                Lobby
              </Button>
              <Button variant="primary" fullWidth onClick={handleRematch}>
                Rematch
              </Button>
            </div>
          </div>
        </div>
      )}

      <GamePauseModal
        isOpen={isPaused && gameState.phase !== 'finished'}
        gameId="connect4"
        matchSubtitle={`Connect 4 · ${config.mode === 'offline_ai' ? `vs AI (${config.aiDifficulty})` : '2P Local'}`}
        onResume={() => setIsPaused(false)}
        onRestart={handleRematch}
        onExit={onExit}
      />

      {gameState.phase !== 'finished' && !isPaused && (
        <MatchChatBox
          resetKey={gameState.startedAt}
          currentUserId={profile.playerId}
          currentUserName={
            config.mode === 'pass_and_play' ? activePlayer.name : profile.displayName
          }
          currentAvatarKey={profile.avatarKey}
          positionClass="bottom-[66px] right-3 sm:bottom-5 sm:right-5"
        />
      )}
    </div>
  );
}
