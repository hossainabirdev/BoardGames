import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Bot,
  Clock,
  Globe,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  CraftCoinEmblem,
  CraftGameEmblem,
} from '../../design-system/components/GameCraftIcons';
import { pickRandomBotIdentity } from '../../shared/constants/bots';
import { COIN_ECONOMY, getAiBotWinReward } from '../../shared/constants/economy';
import { GAME_CATALOG } from '../../shared/constants/games';
import { GAME_VISUAL_THEMES } from '../../shared/constants/gameTheme';
import { useOnlineStatus } from '../../pwa/OfflineIndicator';
import { soundService } from '../../services/audio/soundService';
import { hapticService } from '../../services/haptics/hapticService';
import type { AiDifficulty, GameId } from '../../shared/types/domain';
import type { LudoFormat } from '../../engines/ludo/ludoEngine';
import type { LudoMatchConfig } from '../ludo/LudoGameScreen';
import type { ChessMatchConfig } from '../chess/ChessGameScreen';
import type { CarromMatchConfig } from '../carrom/CarromGameScreen';
import type { Connect4MatchConfig } from '../connect4/Connect4GameScreen';

interface GameModeModalProps {
  gameId: GameId | null;
  onClose: () => void;
  onSelectGame?: (gameId: GameId) => void;
  onStartLudo: (config: LudoMatchConfig) => void;
  onStartChess: (config: ChessMatchConfig) => void;
  onStartCarrom: (config: CarromMatchConfig) => void;
  onStartConnect4: (config: Connect4MatchConfig) => void;
  onOpenOnline: (gameId: GameId) => void;
  onOpenPrivateRoom: (gameId: GameId) => void;
}

type SelectedMode = 'offline_ai' | 'pass_and_play' | 'online_quick' | 'friends';

const AI_LEVELS: readonly { id: AiDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'expert', label: 'Expert' },
];

const INTERNATIONAL_RULE_LABEL: Record<GameId, string> = {
  ludo: 'Intl Ludo · 6 to exit, 8 safe stars, exact goal, 3×6 forfeit',
  chess: 'FIDE Rules · Castling, en passant, promotion & draw detection',
  carrom: 'ICF Rules · Queen cover required, striker foul penalty',
  connect4: 'Standard 7×6 · Gravity drop, 4-in-a-row win or draw',
};

export function GameModeModal({
  gameId,
  onClose,
  onStartLudo,
  onStartChess,
  onStartCarrom,
  onStartConnect4,
  onOpenOnline,
  onOpenPrivateRoom,
}: GameModeModalProps) {
  const isOnline = useOnlineStatus();
  const prefersReduced = useReducedMotion();
  const [selectedMode, setSelectedMode] = useState<SelectedMode>('offline_ai');
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('medium');
  const [ludoFormat, setLudoFormat] = useState<LudoFormat>('4p');
  const [carromFormat, setCarromFormat] = useState<'singles' | 'doubles'>('singles');
  const [chessClock, setChessClock] = useState<'none' | '5min' | '10min'>('none');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setSelectedMode('offline_ai');
    setImgFailed(false);
  }, [gameId]);

  const game = gameId ? GAME_CATALOG.find((g) => g.id === gameId) : null;

  const handleStartMatch = () => {
    if (!gameId) return;
    soundService.playClick();
    hapticService.tap();

    if (selectedMode === 'online_quick') {
      onOpenOnline(gameId);
      return;
    }

    if (selectedMode === 'friends') {
      onOpenPrivateRoom(gameId);
      return;
    }

    const mode = selectedMode;
    if (gameId === 'ludo') {
      onStartLudo({
        mode,
        format: ludoFormat,
        aiDifficulty,
        botOpponent: mode === 'offline_ai' ? pickRandomBotIdentity() : undefined,
      });
      return;
    }

    if (gameId === 'chess') {
      onStartChess({
        mode,
        aiDifficulty,
        clockSeconds:
          chessClock === '5min' ? 300 : chessClock === '10min' ? 600 : null,
        botOpponent: mode === 'offline_ai' ? pickRandomBotIdentity() : undefined,
      });
      return;
    }

    if (gameId === 'carrom') {
      onStartCarrom({
        mode,
        format: carromFormat,
        aiDifficulty,
        botOpponent: mode === 'offline_ai' ? pickRandomBotIdentity() : undefined,
      });
      return;
    }

    onStartConnect4({
      mode,
      aiDifficulty,
      botOpponent: mode === 'offline_ai' ? pickRandomBotIdentity() : undefined,
    });
  };

  const modeTiles: {
    id: SelectedMode;
    title: string;
    sub: string;
    icon: typeof Bot;
    disabled?: boolean;
  }[] = [
    {
      id: 'offline_ai',
      title: 'vs AI',
      sub: `Offline · +${getAiBotWinReward('easy')}–${getAiBotWinReward('expert')} Win`,
      icon: Bot,
    },
    {
      id: 'pass_and_play',
      title: 'Pass & Play',
      sub: gameId === 'ludo' ? 'Local 2P–6P' : 'Same Device',
      icon: Smartphone,
    },
    {
      id: 'online_quick',
      title: 'Online Match',
      sub: isOnline
        ? `${COIN_ECONOMY.ONLINE_MATCH_ENTRY_FEE} → +${COIN_ECONOMY.ONLINE_MATCH_WIN_PAYOUT}`
        : 'Offline · No Internet',
      icon: Globe,
      disabled: !isOnline,
    },
    {
      id: 'friends',
      title: 'Play Friends',
      sub: isOnline ? 'Free Private Room' : 'Offline · No Internet',
      icon: Users,
      disabled: !isOnline,
    },
  ];

  return (
    <AnimatePresence>
      {gameId && game && (
        <motion.div
          key="game-mode-compact-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReduced ? 0.05 : 0.16 }}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key={gameId}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-2xl overflow-hidden bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 shadow-2xl"
          >
            {/* Compact Board Banner */}
            <div className="relative h-24 w-full bg-slate-900 overflow-hidden">
              {!imgFailed && (
                <img
                  src={game.imageUrl}
                  alt={game.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-slate-950/20" />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close mode selector"
                className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-slate-950/60 hover:bg-slate-950/85 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X size={16} />
              </button>

              <div className="absolute inset-x-4 bottom-2.5 flex items-center gap-2.5 text-white">
                <CraftGameEmblem gameId={gameId} size={34} className="shrink-0 drop-shadow-md" />
                <div className="min-w-0">
                  <h2 className="text-lg font-display font-bold leading-tight truncate">
                    0{game.order}. {game.name}
                  </h2>
                  <p className="text-[11px] text-amber-300/95 truncate">
                    {INTERNATIONAL_RULE_LABEL[gameId]}
                  </p>
                </div>
              </div>
            </div>

            {/* Compact Body: 4 Mode Tiles + Focused Options for Selected Mode */}
            <div className="p-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                {modeTiles.map((tile) => {
                  const Icon = tile.icon;
                  const active = selectedMode === tile.id;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      disabled={tile.disabled}
                      onClick={() => {
                        if (tile.disabled) return;
                        soundService.playClick();
                        setSelectedMode(tile.id);
                      }}
                      className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                        tile.disabled
                          ? 'bg-slate-100/80 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800/70 text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed'
                          : active
                            ? 'bg-blue-600/10 border-blue-500 ring-1 ring-blue-500/35 text-slate-900 dark:text-white cursor-pointer'
                            : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Icon size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold leading-tight truncate">{tile.title}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {tile.sub}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Mode-Specific Compact Options Drawer */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selectedMode}
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.14 }}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 space-y-2.5"
                >
                  {(selectedMode === 'offline_ai' || selectedMode === 'pass_and_play') && (
                    <>
                      {gameId === 'ludo' && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Players
                            </span>
                            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                              {ludoFormat === '5p' || ludoFormat === '6p'
                                ? '6-Arm Star Board'
                                : 'Classic 4-Corner Board'}
                            </span>
                          </div>
                          <div className="grid grid-cols-5 gap-1.5">
                            {(['2p', '3p', '4p', '5p', '6p'] as const).map((fmt) => (
                              <button
                                key={fmt}
                                type="button"
                                onClick={() => {
                                  soundService.playClick();
                                  setLudoFormat(fmt);
                                }}
                                className={`py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                  ludoFormat === fmt
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {fmt.toUpperCase()}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {gameId === 'carrom' && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Format
                          </span>
                          <div className="flex gap-1.5">
                            {(['singles', 'doubles'] as const).map((fmt) => (
                              <button
                                key={fmt}
                                type="button"
                                onClick={() => {
                                  soundService.playClick();
                                  setCarromFormat(fmt);
                                }}
                                className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                  carromFormat === fmt
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {fmt === 'singles' ? '1v1' : '2v2'}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {gameId === 'chess' && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                            <Clock size={12} /> Clock
                          </span>
                          <div className="flex gap-1">
                            {(
                              [
                                { id: 'none', label: 'No Clock' },
                                { id: '5min', label: '5m' },
                                { id: '10min', label: '10m' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  soundService.playClick();
                                  setChessClock(opt.id);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                  chessClock === opt.id
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {selectedMode === 'offline_ai' && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-600 dark:text-slate-300">
                              AI Level
                            </span>
                            <span className="font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                              <CraftCoinEmblem size={12} /> Win +{getAiBotWinReward(aiDifficulty)}
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {AI_LEVELS.map((lvl) => (
                              <button
                                key={lvl.id}
                                type="button"
                                onClick={() => {
                                  soundService.playClick();
                                  setAiDifficulty(lvl.id);
                                }}
                                className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors flex flex-col items-center leading-tight ${
                                  aiDifficulty === lvl.id
                                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <span>{lvl.label}</span>
                                <span className="text-[9px] opacity-80">+{getAiBotWinReward(lvl.id)}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {selectedMode === 'pass_and_play' && gameId === 'connect4' && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          Classic 7×6 local 2-player turn-by-turn match on this device.
                        </p>
                      )}
                    </>
                  )}

                  {selectedMode === 'online_quick' && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 dark:text-slate-300">
                        Live matchmaking · Entry {COIN_ECONOMY.ONLINE_MATCH_ENTRY_FEE} coins
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                        Win +{COIN_ECONOMY.ONLINE_MATCH_WIN_PAYOUT}
                      </span>
                    </div>
                  )}

                  {selectedMode === 'friends' && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 dark:text-slate-300">
                        Host 6-digit table or invite from Friend List
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0">
                        <ShieldCheck size={13} /> Free
                      </span>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Single Crisp Play / Start Action Button */}
              <button
                type="button"
                onClick={handleStartMatch}
                className={`w-full min-h-[44px] rounded-xl inline-flex items-center justify-center gap-2 text-sm font-bold transition-all cursor-pointer active:scale-[0.985] ${
                  selectedMode === 'online_quick'
                    ? 'bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-600 text-white shadow-[0_3px_0_#1e40af]'
                    : selectedMode === 'friends'
                      ? 'bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-600 text-white shadow-[0_3px_0_#047857]'
                      : GAME_VISUAL_THEMES[gameId].accentButton
                }`}
              >
                {selectedMode === 'online_quick' ? (
                  <Sparkles size={16} />
                ) : (
                  <Play size={16} fill="currentColor" />
                )}
                <span>
                  {selectedMode === 'offline_ai'
                    ? `Play ${game.name}`
                    : selectedMode === 'pass_and_play'
                      ? `Start Pass & Play`
                      : selectedMode === 'online_quick'
                        ? `Go to Online Match`
                        : `Open Friends Room`}
                </span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
