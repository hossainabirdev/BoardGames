import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Loader2,
  Lock,
  Medal,
  Radio,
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
import {
  BADGE_MIXED_CROWN_CLASH,
  BADGE_MIXED_GALLERY,
  BADGE_MIXED_GRANDMASTER_VAULT,
  BADGE_MIXED_NEON_ARENA,
  BADGE_MIXED_TABLETOP_MEDLEY,
  GAME_CATALOG,
  ONLINE_GATE_MIXED_ART,
  ONLINE_MIXED_BANNER,
  PROFILE_CAREER_BANNER,
  PROFILE_IDENTITY_BANNER,
  TROPHY_MIXED_BANNER,
} from '../../shared/constants/games';
import { GAME_VISUAL_THEMES } from '../../shared/constants/gameTheme';
import type {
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

const BOT_WAIT_TIMEOUT_SECONDS = 10;
const ONLINE_ARENA_GAMES = GAME_CATALOG;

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
    checkers: 'standard',
    tictactoe: 'standard',
    memory: 'standard',
    snakes_ladders: '2p',
    uno: '2p',
  });
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Matchmaking state
  const [activeTicket, setActiveTicket] = useState<MatchmakingTicketStatus | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [loadingGame, setLoadingGame] = useState<GameId | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const activeTicketRef = useRef<MatchmakingTicketStatus | null>(null);
  activeTicketRef.current = activeTicket;
  const autoFallbackInFlightRef = useRef<string | null>(null);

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

  // Horizontal scroll support (touch, mouse wheel, pointer drag, chevron arrows) for filter strip
  const filterScrollRef = useRef<HTMLDivElement | null>(null);
  const filterChipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dragScrollRef = useRef<{
    isDown: boolean;
    startX: number;
    startScrollLeft: number;
    dragged: boolean;
  }>({ isDown: false, startX: 0, startScrollLeft: 0, dragged: false });
  const [filterScrollEdges, setFilterScrollEdges] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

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

  const loadLeaderboard = async (gameFilter: GameId | 'all', silent = false) => {
    if (!silent) {
      setLoadingLeaderboard(true);
    }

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
    if (!silent) {
      setLoadingLeaderboard(false);
    }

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
    if (sectionTab !== 'leaderboard') return;
    void loadLeaderboard(leaderboardFilter, false);

    const refreshInterval = window.setInterval(() => {
      void loadLeaderboard(leaderboardFilter, true);
    }, 45000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadLeaderboard(leaderboardFilter, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(refreshInterval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionTab, leaderboardFilter, profile.playerId, profile.email, isCloudUser]);

  const updateFilterScrollEdges = () => {
    const el = filterScrollRef.current;
    if (!el) return;
    setFilterScrollEdges({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  };

  useEffect(() => {
    if (sectionTab !== 'leaderboard') return;
    const raf = window.requestAnimationFrame(updateFilterScrollEdges);
    window.addEventListener('resize', updateFilterScrollEdges);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateFilterScrollEdges);
    };
  }, [sectionTab, isOnline]);

  useEffect(() => {
    if (sectionTab !== 'leaderboard') return;
    const chip = filterChipRefs.current[leaderboardFilter];
    if (chip) {
      chip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [leaderboardFilter, sectionTab]);

  const handleAddLeaderboardFriend = async (entry: LeaderboardEntry) => {
    soundService.playClick();
    if (!isCloudUser) {
      onOpenAuth();
      return;
    }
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
      autoFallbackInFlightRef.current = null;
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

  // After 10 seconds without a human match, seamlessly fill open seats with random difficulty and start
  useEffect(() => {
    if (!activeTicket || activeTicket.status !== 'waiting') return;
    if (elapsedSeconds < BOT_WAIT_TIMEOUT_SECONDS) return;
    if (autoFallbackInFlightRef.current === activeTicket.ticketId) return;

    autoFallbackInFlightRef.current = activeTicket.ticketId;
    void backendAdapter.acceptBotFallback(activeTicket.ticketId).then((res) => {
      if (res.ok && res.data) {
        setActiveTicket(null);
        soundService.playChime();
        hapticService.success();
        onEnterRoom(res.data);
      } else {
        autoFallbackInFlightRef.current = null;
      }
    });
  }, [activeTicket, elapsedSeconds, onEnterRoom]);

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
    });
    setLoadingGame(null);

    if (!res.ok || !res.data) {
      if (res.error?.code === 'INVALID_GAME') {
        const gameLabel = GAME_CATALOG.find((g) => g.id === gameId)?.name ?? gameId;
        setErrorMsg(
          `Live online matchmaking for ${gameLabel} requires deploying the server update. You can play ${gameLabel} vs AI Bots & Pass & Play offline right now!`,
        );
      } else {
        setErrorMsg(res.error?.message ?? 'Unable to enter matchmaking queue.');
      }
      return;
    }

    const ticket = res.data.status;
    if (ticket.status === 'matched' && ticket.room) {
      soundService.playChime();
      hapticService.success();
      onEnterRoom(ticket.room);
      return;
    }

    autoFallbackInFlightRef.current = null;
    setElapsedSeconds(0);
    setActiveTicket(ticket);
  };

  const handleCancelMatchmaking = async () => {
    soundService.playClick();
    autoFallbackInFlightRef.current = null;
    if (activeTicket) {
      await backendAdapter.leaveMatchmaking(activeTicket.ticketId);
    }
    setActiveTicket(null);
    setElapsedSeconds(0);
  };

  const currentSessionUserId = backendAdapter.getSessionUser()?.userId ?? profile.playerId;
  const headerArtGame =
    sectionTab === 'leaderboard' && leaderboardFilter !== 'all'
      ? GAME_CATALOG.find((g) => g.id === leaderboardFilter)
      : null;
  const headerArtSrc = headerArtGame?.imageUrl ?? ONLINE_MIXED_BANNER;
  const headerArtKey = headerArtGame ? `header_${headerArtGame.id}` : 'header_online_mixed';

  return (
    <div className="space-y-4">
      {/* Compact Unified Online Arena Header with Directional Gradient Mixed-Game Reveal */}
      <section className="relative overflow-hidden p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#0b1325] border border-slate-200/90 dark:border-cyan-400/20 game-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {!failedImages[headerArtKey] && (
          <img
            src={headerArtSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedImages((prev) => ({ ...prev, [headerArtKey]: true }))
            }
            className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.52] dark:opacity-[0.86] transition-opacity duration-300"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/90 via-white/48 to-transparent dark:from-[#070d1c]/90 dark:via-[#0a1328]/42 dark:to-transparent"
        />

        <div className="relative z-10 flex items-center gap-3">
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
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-white/80 dark:bg-[#091224]/85 backdrop-blur-xs border border-slate-200/90 dark:border-cyan-400/25 text-[11px] font-semibold text-slate-700 dark:text-slate-100 tabular-nums">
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
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {sectionTab === 'leaderboard'
                ? 'Auto-syncs on your 1st online match · Refreshes every 12 hours'
                : `${COIN_ECONOMY.ONLINE_MATCH_ENTRY_FEE} coin entry · +${COIN_ECONOMY.ONLINE_MATCH_WIN_PAYOUT} win payout`}
            </p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">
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
        <section className="relative overflow-hidden p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#0b1325] border border-amber-500/35 game-card text-center">
          {!failedImages['arena-offline'] && (
            <img
              src={BADGE_MIXED_TABLETOP_MEDLEY}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedImages((prev) => ({ ...prev, ['arena-offline']: true }))
              }
              className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.46] dark:opacity-[0.78]"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/92 via-white/64 to-transparent dark:from-[#070d1c]/90 dark:via-[#091226]/52 dark:to-transparent"
          />
          <div className="relative z-10 space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 flex items-center justify-center backdrop-blur-xs">
              <WifiOff size={22} />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                No Internet Connection
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Online matchmaking and leaderboards are turned off while offline. Enjoy <strong>vs AI</strong> and <strong>Pass &amp; Play</strong> — your progress syncs automatically when you reconnect.
              </p>
            </div>
            {onPlayOffline && (
              <Button variant="primary" size="md" onClick={onPlayOffline}>
                <Bot size={15} />
                Play Offline (vs AI / Pass &amp; Play)
              </Button>
            )}
          </div>
        </section>
      ) : sectionTab === 'matchmaking' ? (
        !isCloudUser ? (
          <section className="relative overflow-hidden p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#0b1325] border border-blue-500/30 dark:border-cyan-400/25 game-card text-center">
            {!failedImages['arena-gate'] && (
              <img
                src={ONLINE_GATE_MIXED_ART}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, ['arena-gate']: true }))
                }
                className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.48] dark:opacity-[0.80]"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/92 via-white/64 to-transparent dark:from-[#070d1c]/90 dark:via-[#091226]/52 dark:to-transparent"
            />
            <div className="relative z-10 space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-600/12 dark:bg-cyan-500/15 border border-blue-500/30 dark:border-cyan-400/35 text-blue-600 dark:text-cyan-300 flex items-center justify-center backdrop-blur-xs">
                <Lock size={22} />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  Sign In to Enter Online Arena
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Online Quick Match &amp; live coin wagers require a free BoardGames account. Offline <strong>vs AI</strong> and <strong>Pass &amp; Play</strong> are always open without login.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button variant="primary" size="md" onClick={onOpenAuth}>
                  <Sparkles size={15} />
                  Sign In / Create Account
                </Button>
              </div>
            </div>
          </section>
        ) : (
        <>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300 flex flex-wrap items-center justify-between gap-2"
            >
              <span>{errorMsg}</span>
              {onPlayOffline && (
                <button
                  type="button"
                  onClick={onPlayOffline}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer shrink-0"
                >
                  Play Offline
                </button>
              )}
            </div>
          )}

          {/* Compact Matchmaking Cards with Inline Queue Radar (9 live online games) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {ONLINE_ARENA_GAMES.map((game, idx) => {
              const theme = GAME_VISUAL_THEMES[game.id];
              const activeFormat = selectedFormats[game.id] ?? game.formats[0]?.id ?? 'standard';
              const isHighlighted = initialGameId === game.id;
              const imgFailed = Boolean(failedImages[game.id]);
              const bodyArtSrc = BADGE_MIXED_GALLERY[idx % BADGE_MIXED_GALLERY.length];
              const bodyArtKey = `online_body_${game.id}`;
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
                  className={`rounded-2xl overflow-hidden bg-white dark:bg-[#0d1629] border game-card flex flex-col justify-between transition-all ${
                    isSearchingThis
                      ? 'border-blue-500 dark:border-cyan-400 ring-2 ring-blue-500/20 dark:ring-cyan-400/25 shadow-lg'
                      : isHighlighted
                        ? theme.selectedCard
                        : `border-slate-200/90 dark:border-cyan-400/15 ${theme.hoverBorder}`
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
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/42 to-transparent" />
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

                  {/* Dynamic Card Body with Subtle Corner Reveal */}
                  <div className="relative overflow-hidden p-3.5 flex-1 flex flex-col justify-between">
                    {!failedImages[bodyArtKey] && (
                      <img
                        src={bodyArtSrc}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [bodyArtKey]: true }))
                        }
                        className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.14] dark:opacity-[0.26]"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/96 via-white/85 to-white/45 dark:from-[#081020]/94 dark:via-[#0d1629]/82 dark:to-transparent"
                    />
                    <div className="relative z-10 flex-1 flex flex-col justify-between">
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

                          <div className="space-y-1.5">
                            <div className="flex justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                              <span>
                                {elapsedSeconds >= 7
                                  ? 'Connecting to available table...'
                                  : 'Searching online players nearby...'}
                              </span>
                              <span>
                                {Math.min(elapsedSeconds, BOT_WAIT_TIMEOUT_SECONDS)}s / {BOT_WAIT_TIMEOUT_SECONDS}s
                              </span>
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
                  </div>
                </motion.article>
              );
            })}
          </div>
        </>
        )
      ) : (
        /* Clean Podium + Standings Arena Leaderboard (Publicly Viewable) */
        <section className="space-y-3.5">
          {/* Game Filter (single-row horizontally scrollable via swipe, wheel, drag, or arrows; auto-refreshes silently) */}
          <div className="relative overflow-hidden flex items-center gap-1.5 p-2 sm:p-2.5 rounded-2xl bg-white dark:bg-[#0d1629] border border-slate-200/90 dark:border-cyan-400/20 game-card">
            {!failedImages[leaderboardFilter === 'all' ? 'lb_filter_all' : headerArtKey] && (
              <img
                src={leaderboardFilter === 'all' ? BADGE_MIXED_NEON_ARENA : headerArtSrc}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({
                    ...prev,
                    [leaderboardFilter === 'all' ? 'lb_filter_all' : headerArtKey]: true,
                  }))
                }
                className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.16] dark:opacity-[0.30]"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/40 dark:from-[#081020]/94 dark:via-[#0d1629]/72 dark:to-transparent"
            />
            {filterScrollEdges.left && (
              <button
                type="button"
                aria-label="Scroll games left"
                onClick={() => {
                  filterScrollRef.current?.scrollBy({ left: -160, behavior: 'smooth' });
                }}
                className="relative z-10 w-7 h-7 rounded-lg bg-white/95 dark:bg-[#081020]/95 border border-slate-200 dark:border-cyan-400/25 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 shadow-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft size={14} />
              </button>
            )}
            <div
              ref={filterScrollRef}
              onScroll={updateFilterScrollEdges}
              onWheel={(e) => {
                const el = filterScrollRef.current;
                if (!el) return;
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
                  el.scrollLeft += e.deltaY;
                }
              }}
              onMouseDown={(e) => {
                const el = filterScrollRef.current;
                if (!el) return;
                dragScrollRef.current = {
                  isDown: true,
                  startX: e.pageX - el.offsetLeft,
                  startScrollLeft: el.scrollLeft,
                  dragged: false,
                };
              }}
              onMouseMove={(e) => {
                const el = filterScrollRef.current;
                const d = dragScrollRef.current;
                if (!el || !d.isDown) return;
                const x = e.pageX - el.offsetLeft;
                const delta = x - d.startX;
                if (Math.abs(delta) > 5) {
                  d.dragged = true;
                  e.preventDefault();
                }
                el.scrollLeft = d.startScrollLeft - delta;
              }}
              onMouseUp={() => {
                dragScrollRef.current.isDown = false;
              }}
              onMouseLeave={() => {
                dragScrollRef.current.isDown = false;
              }}
              className="relative z-10 flex-1 min-w-0 flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar touch-pan-x select-none cursor-grab active:cursor-grabbing"
            >
              {(
                [
                  { id: 'all', label: 'All Games' },
                  ...GAME_CATALOG.map((g) => ({ id: g.id, label: g.name })),
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  ref={(node) => {
                    filterChipRefs.current[item.id] = node;
                  }}
                  type="button"
                  onClick={() => {
                    if (dragScrollRef.current.dragged) {
                      dragScrollRef.current.dragged = false;
                      return;
                    }
                    soundService.playClick();
                    setLeaderboardFilter(item.id);
                  }}
                  className={`shrink-0 whitespace-nowrap min-h-[30px] px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-semibold border cursor-pointer transition-all ${
                    leaderboardFilter === item.id
                      ? 'bg-blue-600 text-white border-blue-600 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-400/40 shadow-xs'
                      : 'bg-slate-50/90 dark:bg-[#081020]/90 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {filterScrollEdges.right && (
              <button
                type="button"
                aria-label="Scroll games right"
                onClick={() => {
                  filterScrollRef.current?.scrollBy({ left: 160, behavior: 'smooth' });
                }}
                className="relative z-10 w-7 h-7 rounded-lg bg-white/95 dark:bg-[#081020]/95 border border-slate-200 dark:border-cyan-400/25 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 shadow-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight size={14} />
              </button>
            )}
          </div>

          {/* 12-Hour Schedule Strip (Desktop Only) & Pinned User Rank */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div className="hidden md:flex relative overflow-hidden min-h-[42px] px-3 py-2 rounded-2xl bg-white dark:bg-[#0d1629] border border-slate-200 dark:border-cyan-400/20 items-center justify-between gap-2 text-[11px]">
              {!failedImages['lb_schedule'] && (
                <img
                  src={PROFILE_CAREER_BANNER}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, lb_schedule: true }))
                  }
                  className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.15] dark:opacity-[0.26]"
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/40 dark:from-[#081020]/94 dark:via-[#0d1629]/72 dark:to-transparent"
              />
              <div className="relative z-10 flex items-center gap-2 text-slate-700 dark:text-slate-200 font-semibold">
                <Clock size={14} className="text-amber-500 shrink-0" />
                <span>Updates every 12 hours (12 AM &amp; 12 PM)</span>
              </div>
              {leaderboard?.nextUpdateAt && (
                <span className="relative z-10 px-2 py-0.5 rounded-md bg-white/90 dark:bg-[#081020]/90 border border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                  Next:{' '}
                  {new Date(leaderboard.nextUpdateAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>

            {!isCloudUser ? (
              <div className="relative overflow-hidden px-3.5 py-2 rounded-2xl bg-white dark:bg-[#0d1629] border border-blue-500/30 dark:border-cyan-400/25 flex items-center justify-between gap-2.5 text-[11px]">
                {!failedImages['lb_rank_gate'] && (
                  <img
                    src={PROFILE_IDENTITY_BANNER}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, lb_rank_gate: true }))
                    }
                    className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.15] dark:opacity-[0.26]"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/40 dark:from-[#081020]/94 dark:via-[#0d1629]/72 dark:to-transparent"
                />
                <span className="relative z-10 font-medium text-slate-700 dark:text-slate-200">
                  Sign in &amp; play 1 online match to earn your own rank.
                </span>
                <div className="relative z-10 shrink-0">
                  <Button variant="primary" size="sm" onClick={onOpenAuth}>
                    Sign In
                  </Button>
                </div>
              </div>
            ) : leaderboard?.myRank ? (
              <div className="relative overflow-hidden px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#0d1629] border border-blue-500/35 dark:border-cyan-400/30 flex items-center justify-between gap-2">
                {!failedImages['lb_my_rank'] && (
                  <img
                    src={TROPHY_MIXED_BANNER}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, lb_my_rank: true }))
                    }
                    className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.15] dark:opacity-[0.26]"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/40 dark:from-[#081020]/94 dark:via-[#0d1629]/72 dark:to-transparent"
                />
                <div className="relative z-10 flex items-center gap-2 text-xs min-w-0">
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
                  className="relative z-10 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#081020]/90 border border-slate-200/70 dark:border-cyan-400/20 text-xs font-bold text-blue-600 dark:text-cyan-300 hover:underline inline-flex items-center gap-0.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span>My Card</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            ) : !hasUnlockedLeaderboard ? (
              <div className="relative overflow-hidden px-3.5 py-2 rounded-2xl bg-white dark:bg-[#0d1629] border border-amber-500/35 flex items-center justify-between gap-2.5 text-[11px]">
                {!failedImages['lb_unlock_rank'] && (
                  <img
                    src={PROFILE_IDENTITY_BANNER}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, lb_unlock_rank: true }))
                    }
                    className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.15] dark:opacity-[0.26]"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/40 dark:from-[#081020]/94 dark:via-[#0d1629]/72 dark:to-transparent"
                />
                <span className="relative z-10 font-medium text-slate-700 dark:text-slate-200">
                  Play 1 online match to appear on the leaderboard.
                </span>
                <div className="relative z-10 shrink-0">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      soundService.playClick();
                      setSectionTab('matchmaking');
                    }}
                  >
                    Play Online
                  </Button>
                </div>
              </div>
            ) : (
              <div className="relative overflow-hidden px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#0d1629] border border-slate-200 dark:border-cyan-400/20 text-[11px] text-slate-600 dark:text-slate-300 flex items-center">
                {!failedImages['lb_cycle_info'] && (
                  <img
                    src={PROFILE_IDENTITY_BANNER}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, lb_cycle_info: true }))
                    }
                    className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.15] dark:opacity-[0.26]"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/40 dark:from-[#081020]/94 dark:via-[#0d1629]/72 dark:to-transparent"
                />
                <span className="relative z-10">
                  Ranked players appear here as standings update each cycle.
                </span>
              </div>
            )}
          </div>

          {loadingLeaderboard && !leaderboard ? (
            <div
              className="space-y-3 min-h-[340px]"
              aria-busy="true"
              aria-label="Loading arena standings"
            >
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3 items-end pt-1">
                <div className="h-[112px] sm:h-[136px] rounded-2xl bg-white dark:bg-[#0d1629] border border-slate-200/80 dark:border-slate-800 animate-pulse" />
                <div className="h-[126px] sm:h-[154px] rounded-2xl bg-white dark:bg-[#0d1629] border border-slate-200/80 dark:border-slate-800 animate-pulse" />
                <div className="h-[108px] sm:h-[128px] rounded-2xl bg-white dark:bg-[#0d1629] border border-slate-200/80 dark:border-slate-800 animate-pulse" />
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#0d1629] border border-slate-200/90 dark:border-cyan-400/20 divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="px-3 py-2.5 flex items-center justify-between gap-2.5 animate-pulse"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="w-7 h-7 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
                      <div className="space-y-1.5 flex-1">
                        <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-2.5 w-20 rounded bg-slate-200/80 dark:bg-slate-800/80" />
                      </div>
                    </div>
                    <div className="h-3 w-12 rounded bg-slate-200 dark:bg-slate-800 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          ) : !leaderboard || leaderboard.entries.length === 0 ? (
            <div className="relative overflow-hidden p-8 rounded-2xl bg-white dark:bg-[#0b1325] border border-slate-200/90 dark:border-cyan-400/20 text-center">
              {!failedImages['lb-empty'] && (
                <img
                  src={BADGE_MIXED_TABLETOP_MEDLEY}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, ['lb-empty']: true }))
                  }
                  className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.44] dark:opacity-[0.74]"
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/94 via-white/68 to-transparent dark:from-[#070d1c]/90 dark:via-[#0a1326]/54 dark:to-transparent"
              />
              <div className="relative z-10 space-y-2">
                <Trophy size={26} className="mx-auto text-amber-500" />
                <p className="text-sm font-bold">No Ranked Players Yet</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
                  Finish a match to appear in the current 12-hour Arena standings.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Top 3 Champions Podium Showcase */}
              {leaderboard.entries.length >= 2 && (
                <div className="grid grid-cols-3 gap-1.5 sm:gap-3 items-end pt-1">
                  {[
                    leaderboard.entries[1] ?? null,
                    leaderboard.entries[0] ?? null,
                    leaderboard.entries[2] ?? null,
                  ].map((podiumEntry, slotIdx) => {
                    if (!podiumEntry) {
                      return (
                        <div
                          key={`empty-podium-${slotIdx}`}
                          className="h-28 sm:h-32 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex items-center justify-center text-[11px] text-slate-400"
                        >
                          #3 Open
                        </div>
                      );
                    }
                    const isFirst = podiumEntry.rank === 1;
                    const isSecond = podiumEntry.rank === 2;
                    const isMe = podiumEntry.userId === currentSessionUserId;
                    const podiumArt =
                      [
                        BADGE_MIXED_GRANDMASTER_VAULT,
                        TROPHY_MIXED_BANNER,
                        BADGE_MIXED_CROWN_CLASH,
                      ][slotIdx] ?? TROPHY_MIXED_BANNER;
                    const podiumArtKey = `podium_${slotIdx}`;
                    const cardTheme = isFirst
                      ? 'bg-gradient-to-b from-amber-400/18 via-white to-amber-500/10 dark:from-amber-500/20 dark:via-[#0d1629] dark:to-amber-600/10 border-amber-400/60 shadow-md min-h-[126px] sm:min-h-[154px]'
                      : isSecond
                        ? 'bg-gradient-to-b from-slate-200/45 via-white to-slate-100/40 dark:from-slate-700/30 dark:via-[#0d1629] dark:to-slate-800/25 border-slate-300 dark:border-slate-700 min-h-[112px] sm:min-h-[136px]'
                        : 'bg-gradient-to-b from-orange-300/20 via-white to-orange-400/10 dark:from-orange-500/15 dark:via-[#0d1629] dark:to-orange-700/10 border-orange-400/45 min-h-[108px] sm:min-h-[128px]';

                    return (
                      <button
                        key={podiumEntry.userId}
                        type="button"
                        onClick={() => {
                          soundService.playClick();
                          setFriendFeedback(null);
                          setInspectedPlayer(podiumEntry);
                        }}
                        className={`relative overflow-hidden rounded-2xl border p-2 sm:p-3.5 text-center flex flex-col items-center justify-between gap-1 sm:gap-1.5 transition-transform hover:-translate-y-0.5 cursor-pointer ${cardTheme} ${
                          isMe ? 'ring-2 ring-blue-500/60 dark:ring-cyan-400/60' : ''
                        }`}
                      >
                        {!failedImages[podiumArtKey] && (
                          <img
                            src={podiumArt}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [podiumArtKey]: true }))
                            }
                            className="pointer-events-none select-none art-reveal-corner absolute inset-0 w-full h-full object-cover object-right opacity-[0.14] dark:opacity-[0.26]"
                          />
                        )}
                        <div className="relative z-10 flex items-center gap-1 text-[11px] font-extrabold">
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

                        <div className="relative z-10">
                          <Avatar avatarKey={podiumEntry.avatarKey} size={isFirst ? 'md' : 'sm'} />
                        </div>

                        <div className="relative z-10 w-full min-w-0 space-y-0.5">
                          <p className="text-xs font-bold flex items-center justify-center gap-1 truncate">
                            <CountryFlag countryCode={podiumEntry.countryCode} size="xs" />
                            <span className="truncate">{podiumEntry.displayName}</span>
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            @{podiumEntry.username}
                          </p>
                        </div>

                        <div className="relative z-10 w-full pt-1 border-t border-slate-200/70 dark:border-slate-800/70 tabular-nums">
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
                <div className="rounded-2xl bg-white dark:bg-[#0d1629] border border-slate-200/90 dark:border-cyan-400/20 game-card overflow-hidden">
                  <div className="relative overflow-hidden px-3 sm:px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/90 dark:bg-[#081020]/70 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {!failedImages['lb_table_head'] && (
                      <img
                        src={ONLINE_MIXED_BANNER}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, lb_table_head: true }))
                        }
                        className="pointer-events-none select-none art-reveal-right absolute inset-0 w-full h-full object-cover object-right opacity-[0.14] dark:opacity-[0.24]"
                      />
                    )}
                    <span className="relative z-10">
                      {leaderboardFilter === 'all'
                        ? `Arena Standings (${leaderboard.entries.length})`
                        : `${GAME_CATALOG.find((g) => g.id === leaderboardFilter)?.name ?? ''} Standings (${leaderboard.entries.length})`}
                    </span>
                    <span className="relative z-10">Tap player for stats</span>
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
                          className={`w-full text-left px-2.5 sm:px-3.5 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3 transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-[#081020]/70 ${
                            isMe ? 'bg-blue-50/75 dark:bg-cyan-500/8' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl border bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 text-[11px] sm:text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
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
                  {GAME_CATALOG.map((g, idx) => {
                    const gs = inspectedPlayer.byGame?.[g.id] ?? {
                      matchesPlayed: 0,
                      wins: 0,
                      losses: 0,
                      draws: 0,
                      points: 0,
                    };
                    const isTrailing = idx === GAME_CATALOG.length - 1;
                    return (
                      <div
                        key={g.id}
                        className={`p-2.5 rounded-xl bg-slate-50 dark:bg-[#081020] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 tabular-nums ${
                          isTrailing ? 'col-span-2' : ''
                        }`}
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
                  variant={isCloudUser && friendIds.has(inspectedPlayer.userId) ? 'secondary' : 'primary'}
                  size="sm"
                  disabled={
                    isCloudUser &&
                    (addingFriendId === inspectedPlayer.userId ||
                      friendIds.has(inspectedPlayer.userId))
                  }
                  onClick={() => void handleAddLeaderboardFriend(inspectedPlayer)}
                >
                  {!isCloudUser ? (
                    <>
                      <UserPlus size={14} />
                      Sign In to Add Friend
                    </>
                  ) : friendIds.has(inspectedPlayer.userId) ? (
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
