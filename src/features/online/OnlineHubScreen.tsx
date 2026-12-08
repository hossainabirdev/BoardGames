import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Bot,
  Check,
  ChevronRight,
  Clock,
  Crown,
  Loader2,
  Lock,
  Medal,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../../pwa/OfflineIndicator';
import { Avatar } from '../../design-system/components/Avatar';
import { Button } from '../../design-system/components/Button';
import { CountryFlag } from '../../design-system/components/CountryFlag';
import {
  CraftArenaEmblem,
  CraftCoinEmblem,
  CraftGameEmblem,
  CraftTrophyEmblem,
} from '../../design-system/components/GameCraftIcons';
import { Modal } from '../../design-system/components/Modal';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { localRepository } from '../../offline/repositories/localRepository';
import { soundService } from '../../services/audio/soundService';
import { backendAdapter } from '../../services/backend/backendAdapter';
import { realtimeClient } from '../../services/backend/realtimeClient';
import { hapticService } from '../../services/haptics/hapticService';
import { COIN_ECONOMY } from '../../shared/constants/economy';
import { GAME_CATALOG } from '../../shared/constants/games';
import { GAME_VISUAL_THEMES } from '../../shared/constants/gameTheme';
import type {
  AiDifficulty,
  GameId,
  LeaderboardEntry,
  LeaderboardResponse,
  OnlineAvailabilityStatus,
  PlayerProfile,
} from '../../shared/types/domain';
import type {
  MatchmakingTicketStatus,
  OnlineRoomSnapshot,
} from '../../shared/types/multiplayer';

interface OnlineHubScreenProps {
  profile: PlayerProfile;
  initialGameId?: GameId;
  initialFormat?: string;
  initialSectionTab?: 'matchmaking' | 'leaderboard';
  onEnterRoom: (room: OnlineRoomSnapshot) => void;
  onOpenAuth: () => void;
  onPlayOffline?: () => void;
}

const BOT_WAIT_TIMEOUT_SECONDS = 8;

function getCloudLeaderboardUnlockKey(profile: PlayerProfile): string {
  const sessionUser = backendAdapter.getSessionUser();
  const scope =
    sessionUser && !sessionUser.isGuest
      ? sessionUser.userId
      : profile.email?.trim().toLowerCase() || profile.playerId;
  return `bv_lb_unlocked_${scope}`;
}

export function OnlineHubScreen({
  profile,
  initialGameId,
  initialSectionTab = 'matchmaking',
  onEnterRoom,
  onOpenAuth,
  onPlayOffline,
}: OnlineHubScreenProps) {
  const isOnline = useOnlineStatus();
  const isCloudUser = profile.accountType === 'cloud_authenticated';
  const prefersReduced = useReducedMotion();
  const [sectionTab, setSectionTab] = useState<'matchmaking' | 'leaderboard'>(initialSectionTab);
  const [availability, setAvailability] = useState<OnlineAvailabilityStatus | null>(null);
  const [selectedFormats, setSelectedFormats] = useState<Record<GameId, string>>({
    ludo: '2p',
    chess: 'standard',
    carrom: 'singles',
    connect4: 'standard',
  });
  const [fallbackDifficulty, setFallbackDifficulty] = useState<AiDifficulty>('medium');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Matchmaking state
  const [activeTicket, setActiveTicket] = useState<MatchmakingTicketStatus | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [loadingGame, setLoadingGame] = useState<GameId | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const activeTicketRef = useRef<MatchmakingTicketStatus | null>(null);
  activeTicketRef.current = activeTicket;

  // Leaderboard state
  const [leaderboardFilter, setLeaderboardFilter] = useState<GameId | 'all'>('all');
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [hasUnlockedLeaderboard, setHasUnlockedLeaderboard] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !isCloudUser) return false;
    return window.localStorage?.getItem(getCloudLeaderboardUnlockKey(profile)) === '1';
  });
  const [inspectedPlayer, setInspectedPlayer] = useState<LeaderboardEntry | null>(null);
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [addingFriendId, setAddingFriendId] = useState<string | null>(null);
  const [friendFeedback, setFriendFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSectionTab(initialSectionTab);
  }, [initialSectionTab]);

  useEffect(() => {
    if (!isCloudUser || typeof window === 'undefined') {
      setHasUnlockedLeaderboard(false);
      return;
    }
    setHasUnlockedLeaderboard(
      window.localStorage?.getItem(getCloudLeaderboardUnlockKey(profile)) === '1',
    );
  }, [isCloudUser, profile]);

  const loadLeaderboard = async (gameFilter: GameId | 'all') => {
    setLoadingLeaderboard(true);

    if (isCloudUser) {
      await backendAdapter.ensureOnlineSession(profile);
    }

    const unlockKey = getCloudLeaderboardUnlockKey(profile);
    const localUnlocked =
      isCloudUser &&
      typeof window !== 'undefined' &&
      window.localStorage?.getItem(unlockKey) === '1';

    const res = await backendAdapter.getLeaderboard(gameFilter);
    let friendsRes: { ok: boolean; data?: { userId: string }[] } = { ok: false };
    if (isCloudUser) {
      friendsRes = await backendAdapter.getFriends();
    }
    setLoadingLeaderboard(false);

    if (res.ok && res.data) {
      setLeaderboard(res.data);
      const unlocked = Boolean(
        isCloudUser && (res.data.hasCompletedOnlineMatch || localUnlocked),
      );
      setHasUnlockedLeaderboard(unlocked);
      if (unlocked && typeof window !== 'undefined') {
        try {
          window.localStorage?.setItem(unlockKey, '1');
        } catch {
          // Ignore storage quota issues
        }
      }
    } else {
      let offlineHistoryUnlocked = localUnlocked;
      if (!offlineHistoryUnlocked && isCloudUser) {
        try {
          const recent = await localRepository.getMatchHistoryPage(1, 50, 'all');
          offlineHistoryUnlocked = recent.items.some(
            (m) => m.mode === 'online_quick' || m.mode === 'online_private',
          );
        } catch {
          // Ignore IndexedDB lookup failure
        }
      }
      setHasUnlockedLeaderboard(Boolean(isCloudUser && offlineHistoryUnlocked));
    }

    if (friendsRes.ok && friendsRes.data) {
      setFriendIds(new Set(friendsRes.data.map((f) => f.userId)));
    }
  };

  useEffect(() => {
    if (sectionTab === 'leaderboard') {
      void loadLeaderboard(leaderboardFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionTab, leaderboardFilter, profile.playerId, profile.email, isCloudUser]);

  const handleAddLeaderboardFriend = async (entry: LeaderboardEntry) => {
    soundService.playClick();
    setAddingFriendId(entry.userId);
    setFriendFeedback(null);
    const res = await backendAdapter.addFriend(entry.username);
    setAddingFriendId(null);
    if (res.ok && res.data) {
      soundService.playChime();
      setFriendIds((prev) => new Set(prev).add(res.data!.userId));
      setFriendFeedback(`Added @${entry.username} to your Friends list.`);
    } else {
      setFriendFeedback(res.error?.message ?? 'Unable to add friend right now.');
    }
  };

  useEffect(() => {
    let active = true;
    const loadPresence = async () => {
      const av = await backendAdapter.getOnlineAvailability();
      if (active) setAvailability(av);
    };
    void loadPresence();

    const unsubPresence = realtimeClient.onPresence((p) => {
      if (!active) return;
      setAvailability({
        isBackendConnected: true,
        activeOnlinePlayers: p.activeConnections,
        statusText: `${p.activeConnections} live · ${p.queuedPlayers} in queue`,
      });
    });

    const unsubMatched = realtimeClient.onMatchmakingMatched((ticketId, room) => {
      if (!active) return;
      if (activeTicketRef.current?.ticketId === ticketId) {
        setActiveTicket(null);
        soundService.playChime();
        hapticService.success();
        onEnterRoom(room);
      }
    });

    return () => {
      active = false;
      unsubPresence();
      unsubMatched();
    };
  }, [onEnterRoom]);

  useEffect(() => {
    if (!activeTicket || activeTicket.status !== 'waiting') {
      setElapsedSeconds(0);
      return;
    }

    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      void backendAdapter.getMatchmakingStatus(activeTicket.ticketId).then((res) => {
        if (res.ok && res.data) {
          setActiveTicket(res.data);
          if (res.data.status === 'matched' && res.data.room) {
            setActiveTicket(null);
            soundService.playChime();
            hapticService.success();
            onEnterRoom(res.data.room);
          }
        }
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeTicket, onEnterRoom]);

  const handleFindMatch = async (gameId: GameId) => {
    soundService.playClick();
    hapticService.tap();
    if (!isCloudUser) {
      onOpenAuth();
      return;
    }
    setErrorMsg(null);
    setLoadingGame(gameId);

    const sessionRes = await backendAdapter.ensureOnlineSession(profile);
    if (!sessionRes.ok) {
      setLoadingGame(null);
      setErrorMsg(sessionRes.error?.message ?? 'Unable to connect to online matchmaking.');
      return;
    }
    realtimeClient.ensureConnected();

    const format = selectedFormats[gameId] ?? 'standard';
    const res = await backendAdapter.joinMatchmaking({
      gameId,
      matchFormat: format,
      allowBotFallback: true,
      preferredBotDifficulty: fallbackDifficulty,
    });
    setLoadingGame(null);

    if (!res.ok || !res.data) {
      setErrorMsg(res.error?.message ?? 'Unable to enter matchmaking queue.');
      return;
    }

    const ticket = res.data.status;
    if (ticket.status === 'matched' && ticket.room) {
      soundService.playChime();
      hapticService.success();
      onEnterRoom(ticket.room);
      return;
    }

    setElapsedSeconds(0);
    setActiveTicket(ticket);
  };

  const handleCancelMatchmaking = async () => {
    soundService.playClick();
    if (activeTicket) {
      await backendAdapter.leaveMatchmaking(activeTicket.ticketId);
    }
    setActiveTicket(null);
    setElapsedSeconds(0);
  };

  const handleAcceptBotFallback = async () => {
    if (!activeTicket) return;
    soundService.playClick();
    hapticService.tap();
    const res = await backendAdapter.acceptBotFallback(
      activeTicket.ticketId,
      fallbackDifficulty,
    );
    if (res.ok && res.data) {
      setActiveTicket(null);
      onEnterRoom(res.data);
    } else {
      setErrorMsg(res.error?.message ?? 'Unable to start bot fallback match.');
    }
  };

  const currentSessionUserId = backendAdapter.getSessionUser()?.userId ?? profile.playerId;

  return (
    <div className="space-y-4">
      {/* Compact Unified Online Arena Header with Quick Match / Leaderboard Switch */}
      <section className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 game-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {sectionTab === 'leaderboard' ? (
            <CraftTrophyEmblem size={40} className="shrink-0 drop-shadow-xs" />
          ) : (
            <CraftArenaEmblem size={40} className="shrink-0 drop-shadow-xs" />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {sectionTab === 'leaderboard' ? 'Arena Leaderboard' : 'Online Quick Match'}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                <Radio
                  size={12}
                  className={
                    !isOnline
                      ? 'text-rose-500'
                      : availability?.isBackendConnected
                        ? 'text-emerald-500'
                        : 'text-amber-500'
                  }
                />
                {!isOnline
                  ? 'Offline'
                  : availability
                    ? availability.statusText
                    : 'Connecting...'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {sectionTab === 'leaderboard'
                ? 'Auto-syncs on your 1st online match · Refreshes every 12 hours'
                : `${COIN_ECONOMY.ONLINE_MATCH_ENTRY_FEE} coin entry · +${COIN_ECONOMY.ONLINE_MATCH_WIN_PAYOUT} win payout`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="w-56 sm:w-60">
            <SegmentedControl
              ariaLabel="Online Arena view"
              value={sectionTab}
              onChange={(val) => {
                soundService.playClick();
                setSectionTab(val);
              }}
              options={[
                { value: 'matchmaking', label: 'Quick Match' },
                { value: 'leaderboard', label: 'Leaderboard' },
              ]}
            />
          </div>
        </div>
      </section>

      {!isOnline ? (
        <section className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#11192a] border border-amber-500/35 game-card text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <WifiOff size={22} />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              No Internet Connection
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Online matchmaking and leaderboards are turned off while offline. Enjoy <strong>vs AI</strong> and <strong>Pass &amp; Play</strong> — your progress syncs automatically when you reconnect.
            </p>
          </div>
          {onPlayOffline && (
            <Button variant="primary" size="md" onClick={onPlayOffline}>
              <Bot size={15} />
              Play Offline (vs AI / Pass &amp; Play)
            </Button>
          )}
        </section>
      ) : sectionTab === 'matchmaking' ? (
        !isCloudUser ? (
          <section className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#11192a] border border-blue-500/30 game-card text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-600/12 border border-blue-500/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Lock size={22} />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                Sign In to Enter Online Arena
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Online Quick Match &amp; live coin wagers require a free BoardVerse account. Offline <strong>vs AI</strong> and <strong>Pass &amp; Play</strong> are always open without login.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button variant="primary" size="md" onClick={onOpenAuth}>
                <Sparkles size={15} />
                Sign In / Create Account
              </Button>
            </div>
          </section>
        ) : (
        <>
          {/* Compact Bot Fallback Selector Row */}
          <div className="px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-[#11192a]/85 border border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <Bot size={14} className="text-amber-500" />
              AI Opponent Strength (after 8s wait):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['easy', 'medium', 'hard', 'expert'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setFallbackDifficulty(diff);
                  }}
                  className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-semibold capitalize border cursor-pointer transition-all ${
                    fallbackDifficulty === diff
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          {/* Compact 2x2 Matchmaking Cards with Inline Queue Radar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {GAME_CATALOG.map((game) => {
              const theme = GAME_VISUAL_THEMES[game.id];
              const activeFormat = selectedFormats[game.id] ?? game.formats[0]?.id ?? 'standard';
              const isHighlighted = initialGameId === game.id;
              const imgFailed = Boolean(failedImages[game.id]);
              const isSearchingThis =
                activeTicket?.status === 'waiting' && activeTicket.gameId === game.id;
              const isLockedByOtherQueue =
                Boolean(
                  activeTicket &&
                    activeTicket.status === 'waiting' &&
                    activeTicket.gameId !== game.id,
                );

              return (
                <motion.article
                  key={game.id}
                  whileHover={!isSearchingThis ? { y: -2 } : undefined}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  className={`rounded-2xl overflow-hidden bg-white dark:bg-[#11192a] border game-card flex flex-col justify-between transition-all ${
                    isSearchingThis
                      ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-lg'
                      : isHighlighted
                        ? theme.selectedCard
                        : `border-slate-200/90 dark:border-slate-800 ${theme.hoverBorder}`
                  }`}
                >
                  {/* Sleek Compact Visual Header */}
                  <div className="relative h-24 w-full overflow-hidden bg-slate-900">
                    {!imgFailed ? (
                      <img
                        src={game.imageUrl}
                        alt={`${game.name} online arena`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [game.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                        <span className="text-base font-display font-bold text-white">{game.name}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />
                    <div className="absolute inset-x-3.5 bottom-2.5 flex items-center justify-between gap-2 text-white">
                      <div className="flex items-center gap-2 min-w-0">
                        <CraftGameEmblem gameId={game.id} size={28} className="shrink-0 drop-shadow-md" />
                        <div className="min-w-0">
                          <h3 className="text-base font-bold tracking-tight leading-tight truncate">
                            0{game.order}. {game.name}
                          </h3>
                          <p className="text-[11px] text-white/75 truncate">{theme.subtitle}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/90 tabular-nums shrink-0">
                        <Users size={12} />
                        {isSearchingThis ? 'Searching...' : 'Quick Queue'}
                      </span>
                    </div>
                  </div>

                  {/* Dynamic Card Body: Normal Launch vs Inline Queue Radar */}
                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <AnimatePresence mode="wait" initial={false}>
                      {isSearchingThis && activeTicket ? (
                        <motion.div
                          key="searching"
                          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                          className="space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative w-9 h-9 rounded-xl bg-blue-600/15 border border-blue-500/35 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                                <Loader2 size={18} className="animate-spin" />
                                {!prefersReduced && (
                                  <motion.span
                                    aria-hidden="true"
                                    animate={{ scale: [1, 1.45], opacity: [0.55, 0] }}
                                    transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
                                    className="absolute inset-0 rounded-xl border border-blue-500 pointer-events-none"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                  Finding {game.name} ({activeTicket.matchFormat.toUpperCase()})
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                  Queue: {elapsedSeconds}s · {activeTicket.queuedPlayersForGame} searching
                                </p>
                              </div>
                            </div>

                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void handleCancelMatchmaking()}
                            >
                              <X size={13} />
                              Cancel
                            </Button>
                          </div>

                          {elapsedSeconds >= BOT_WAIT_TIMEOUT_SECONDS ? (
                            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200 min-w-0">
                                <Bot size={15} className="text-amber-600 dark:text-amber-400 shrink-0" />
                                <span className="truncate">
                                  No opponent yet · Play {fallbackDifficulty} AI?
                                </span>
                              </div>
                              <Button
                                variant="gold"
                                size="sm"
                                onClick={() => void handleAcceptBotFallback()}
                              >
                                <Bot size={13} />
                                Play AI
                              </Button>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                                <span>Matching live players...</span>
                                <span>AI option in {BOT_WAIT_TIMEOUT_SECONDS - elapsedSeconds}s</span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-blue-600 transition-all duration-500"
                                  style={{
                                    width: `${Math.min(100, (elapsedSeconds / BOT_WAIT_TIMEOUT_SECONDS) * 100)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </motion.div>
                      ) : (
                        <motion.div
                          key="idle"
                          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                          className="space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 min-h-[34px]">
                            {game.formats.length > 1 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {game.formats.map((f) => (
                                  <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => {
                                      soundService.playClick();
                                      setSelectedFormats((prev) => ({
                                        ...prev,
                                        [game.id]: f.id,
                                      }));
                                    }}
                                    className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all ${
                                      activeFormat === f.id
                                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600 shadow-2xs'
                                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    {f.label}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                {game.tagline}
                              </span>
                            )}
                          </div>

                          <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs tabular-nums">
                              <CraftCoinEmblem size={18} className="shrink-0" />
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
                                {COIN_ECONOMY.ONLINE_MATCH_ENTRY_FEE} → +{COIN_ECONOMY.ONLINE_MATCH_WIN_PAYOUT}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={loadingGame === game.id || isLockedByOtherQueue}
                              onClick={() => void handleFindMatch(game.id)}
                              className={`min-h-[38px] px-3.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-all cursor-pointer active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${theme.accentButton}`}
                            >
                              {loadingGame === game.id ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Sparkles size={13} />
                              )}
                              <span>{loadingGame === game.id ? 'Joining...' : 'Find Match'}</span>
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </>
        )
      ) : !isCloudUser || (!loadingLeaderboard && !hasUnlockedLeaderboard) ? (
        /* Leaderboard Locked Until 1st Online Match Completes */
        <section className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#11192a] border border-amber-500/30 game-card text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-400/20 to-orange-500/15 border border-amber-400/40 text-amber-600 dark:text-amber-300 flex items-center justify-center shadow-xs">
            <Trophy size={26} />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              {isCloudUser
                ? 'Play Your 1st Online Match to Unlock Leaderboard'
                : 'Sign In & Play 1 Online Match'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {isCloudUser
                ? 'As soon as you finish your first online match, the Arena Leaderboard unlocks and your profile syncs automatically. Standings refresh every 12 hours.'
                : 'Sign in with a BoardVerse account and finish one online match to unlock global standings and auto-sync your rank.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {isCloudUser ? (
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  soundService.playClick();
                  setSectionTab('matchmaking');
                }}
              >
                <Sparkles size={15} />
                Play 1st Online Match
              </Button>
            ) : (
              <Button variant="primary" size="md" onClick={onOpenAuth}>
                <Sparkles size={15} />
                Sign In / Create Account
              </Button>
            )}
          </div>
        </section>
      ) : (
        /* Clean Podium + Standings Arena Leaderboard */
        <section className="space-y-3.5">
          {/* Game Filter & Refresh Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 game-card">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Games' },
                  ...GAME_CATALOG.map((g) => ({ id: g.id, label: g.name })),
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setLeaderboardFilter(item.id);
                  }}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-all whitespace-nowrap ${
                    leaderboardFilter === item.id
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <Button
              variant="secondary"
              size="sm"
              disabled={loadingLeaderboard}
              onClick={() => {
                soundService.playClick();
                void loadLeaderboard(leaderboardFilter);
              }}
            >
              <RefreshCw size={13} className={loadingLeaderboard ? 'animate-spin' : ''} />
              Refresh
            </Button>
          </div>

          {/* 12-Hour Schedule Strip & Pinned User Rank */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-semibold">
                <Clock size={14} className="text-amber-500 shrink-0" />
                <span>Updates every 12 hours (12 AM &amp; 12 PM)</span>
              </div>
              {leaderboard?.nextUpdateAt && (
                <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  Next:{' '}
                  {new Date(leaderboard.nextUpdateAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>

            {leaderboard?.myRank ? (
              <div className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600/10 via-indigo-500/8 to-amber-500/10 border border-blue-500/25 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs min-w-0">
                  <span className="px-2 py-0.5 rounded-lg bg-blue-600 text-white font-bold tabular-nums shrink-0">
                    Rank #{leaderboard.myRank.rank}
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums truncate">
                    {leaderboard.myRank.points} pts · {leaderboard.myRank.wins}W/{leaderboard.myRank.losses}L ({leaderboard.myRank.winRate}%)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setFriendFeedback(null);
                    setInspectedPlayer(leaderboard.myRank);
                  }}
                  className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                >
                  <span>My Card</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            ) : (
              <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center">
                Ranked players appear here as standings update each cycle.
              </div>
            )}
          </div>

          {loadingLeaderboard && !leaderboard ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 size={15} className="animate-spin text-blue-600" />
              Loading arena standings...
            </div>
          ) : !leaderboard || leaderboard.entries.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 text-center space-y-2">
              <Trophy size={26} className="mx-auto text-amber-500" />
              <p className="text-sm font-bold">No Ranked Players Yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Finish a match to appear in the current 12-hour Arena standings.
              </p>
            </div>
          ) : (
            <>
              {/* Top 3 Champions Podium Showcase */}
              {leaderboard.entries.length >= 2 && (
                <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end pt-1">
                  {[
                    leaderboard.entries[1] ?? null,
                    leaderboard.entries[0] ?? null,
                    leaderboard.entries[2] ?? null,
                  ].map((podiumEntry, slotIdx) => {
                    if (!podiumEntry) {
                      return (
                        <div
                          key={`empty-podium-${slotIdx}`}
                          className="h-32 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex items-center justify-center text-[11px] text-slate-400"
                        >
                          #3 Open
                        </div>
                      );
                    }
                    const isFirst = podiumEntry.rank === 1;
                    const isSecond = podiumEntry.rank === 2;
                    const isMe = podiumEntry.userId === currentSessionUserId;
                    const cardTheme = isFirst
                      ? 'bg-gradient-to-b from-amber-400/18 via-white to-amber-500/10 dark:from-amber-500/20 dark:via-[#11192a] dark:to-amber-600/10 border-amber-400/60 shadow-md min-h-[154px]'
                      : isSecond
                        ? 'bg-gradient-to-b from-slate-200/45 via-white to-slate-100/40 dark:from-slate-700/30 dark:via-[#11192a] dark:to-slate-800/25 border-slate-300 dark:border-slate-700 min-h-[136px]'
                        : 'bg-gradient-to-b from-orange-300/20 via-white to-orange-400/10 dark:from-orange-500/15 dark:via-[#11192a] dark:to-orange-700/10 border-orange-400/45 min-h-[128px]';

                    return (
                      <button
                        key={podiumEntry.userId}
                        type="button"
                        onClick={() => {
                          soundService.playClick();
                          setFriendFeedback(null);
                          setInspectedPlayer(podiumEntry);
                        }}
                        className={`rounded-2xl border p-2.5 sm:p-3.5 text-center flex flex-col items-center justify-between gap-1.5 transition-transform hover:-translate-y-0.5 cursor-pointer ${cardTheme} ${
                          isMe ? 'ring-2 ring-blue-500/60' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1 text-[11px] font-extrabold">
                          {isFirst ? (
                            <Crown size={14} className="text-amber-500" />
                          ) : (
                            <Medal
                              size={14}
                              className={isSecond ? 'text-slate-400' : 'text-orange-500'}
                            />
                          )}
                          <span>#{podiumEntry.rank}</span>
                        </div>

                        <Avatar avatarKey={podiumEntry.avatarKey} size={isFirst ? 'md' : 'sm'} />

                        <div className="w-full min-w-0 space-y-0.5">
                          <p className="text-xs font-bold flex items-center justify-center gap-1 truncate">
                            <CountryFlag countryCode={podiumEntry.countryCode} size="xs" />
                            <span className="truncate">{podiumEntry.displayName}</span>
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            @{podiumEntry.username}
                          </p>
                        </div>

                        <div className="w-full pt-1 border-t border-slate-200/70 dark:border-slate-800/70 tabular-nums">
                          <p className="text-xs sm:text-sm font-extrabold text-amber-600 dark:text-amber-400">
                            {podiumEntry.points} pts
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {podiumEntry.wins}W · {podiumEntry.winRate}%
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Remaining Standings Table (or single entry card when only 1 player) */}
              {(leaderboard.entries.length === 1 || leaderboard.entries.length > 3) && (
                <div className="rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 game-card overflow-hidden">
                  <div className="px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-900/50 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>
                      {leaderboardFilter === 'all'
                        ? `Arena Standings (${leaderboard.entries.length})`
                        : `${GAME_CATALOG.find((g) => g.id === leaderboardFilter)?.name ?? ''} Standings (${leaderboard.entries.length})`}
                    </span>
                    <span>Tap player for stats</span>
                  </div>
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                    {(leaderboard.entries.length === 1
                      ? leaderboard.entries
                      : leaderboard.entries.slice(3)
                    ).map((entry) => {
                      const isMe = entry.userId === currentSessionUserId;
                      return (
                        <button
                          key={entry.userId}
                          type="button"
                          onClick={() => {
                            soundService.playClick();
                            setFriendFeedback(null);
                            setInspectedPlayer(entry);
                          }}
                          className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/70 ${
                            isMe ? 'bg-blue-50/75 dark:bg-blue-950/25' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <span className="w-8 h-8 rounded-xl border bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                              #{entry.rank}
                            </span>
                            <Avatar avatarKey={entry.avatarKey} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold flex items-center gap-1.5 truncate">
                                <CountryFlag countryCode={entry.countryCode} size="xs" />
                                <span className="truncate">{entry.displayName}</span>
                                {isMe && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-600 text-white shrink-0">
                                    YOU
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                @{entry.username} · {entry.matchesPlayed} played
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0 tabular-nums text-right">
                            <div className="hidden sm:block">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                {entry.wins}W / {entry.losses}L
                              </p>
                              <p className="text-[10px] text-slate-500">{entry.winRate}% WR</p>
                            </div>
                            <div>
                              <p className="text-xs sm:text-sm font-extrabold text-amber-600 dark:text-amber-400">
                                {entry.points} pts
                              </p>
                              <p className="text-[10px] text-slate-500 sm:hidden">
                                {entry.wins}W · {entry.winRate}%
                              </p>
                            </div>
                            <ChevronRight size={15} className="text-slate-400 shrink-0" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Clickable Leaderboard Player Profile Card Modal */}
      <Modal
        isOpen={inspectedPlayer !== null}
        onClose={() => {
          setInspectedPlayer(null);
          setFriendFeedback(null);
        }}
        title={inspectedPlayer?.displayName ?? 'Player Profile'}
        subtitle={
          inspectedPlayer
            ? `@${inspectedPlayer.username} · Rank #${inspectedPlayer.rank}`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {inspectedPlayer && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar avatarKey={inspectedPlayer.avatarKey} size="lg" />
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-bold flex items-center gap-1.5 truncate">
                    <CountryFlag countryCode={inspectedPlayer.countryCode} size="sm" />
                    <span className="truncate">{inspectedPlayer.displayName}</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span>@{inspectedPlayer.username}</span>
                    {inspectedPlayer.isCloudUser && (
                      <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <ShieldCheck size={12} />
                        Verified ID
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <p className="text-lg font-extrabold text-amber-600 dark:text-amber-400">
                  {inspectedPlayer.points} pts
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {inspectedPlayer.coinsBalance} coins
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
              <div className="p-2.5 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200 dark:border-slate-800">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Played</p>
                <p className="text-sm font-bold">{inspectedPlayer.matchesPlayed}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200 dark:border-slate-800">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Wins</p>
                <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  {inspectedPlayer.wins}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200 dark:border-slate-800">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Losses</p>
                <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                  {inspectedPlayer.losses}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-white dark:bg-[#0d1424] border border-slate-200 dark:border-slate-800">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Win Rate</p>
                <p className="text-sm font-bold">{inspectedPlayer.winRate}%</p>
              </div>
            </div>

            {inspectedPlayer.byGame && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Per-Game Standing
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {GAME_CATALOG.map((g) => {
                    const gs = inspectedPlayer.byGame?.[g.id] ?? {
                      matchesPlayed: 0,
                      wins: 0,
                      losses: 0,
                      draws: 0,
                      points: 0,
                    };
                    return (
                      <div
                        key={g.id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 tabular-nums"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CraftGameEmblem gameId={g.id} size={22} className="shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">
                              0{g.order}. {g.name}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {gs.wins}W · {gs.losses}L · {gs.matchesPlayed}M
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400 shrink-0">
                          {gs.points}p
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {friendFeedback && (
              <p
                role="status"
                className="px-3 py-2 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs font-semibold text-blue-700 dark:text-blue-300"
              >
                {friendFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {inspectedPlayer.userId !== currentSessionUserId && inspectedPlayer.isCloudUser && (
                <Button
                  variant={friendIds.has(inspectedPlayer.userId) ? 'secondary' : 'primary'}
                  size="sm"
                  disabled={
                    addingFriendId === inspectedPlayer.userId ||
                    friendIds.has(inspectedPlayer.userId)
                  }
                  onClick={() => void handleAddLeaderboardFriend(inspectedPlayer)}
                >
                  {friendIds.has(inspectedPlayer.userId) ? (
                    <>
                      <Check size={14} />
                      Already Friends
                    </>
                  ) : addingFriendId === inspectedPlayer.userId ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Adding...
                    </>
                  ) : (
                    <>
                      <UserPlus size={14} />
                      Add Friend
                    </>
                  )}
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setInspectedPlayer(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
