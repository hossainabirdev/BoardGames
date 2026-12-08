import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Clock,
  Flame,
  Layers,
  Play,
  Radio,
  Trophy,
  Zap,
} from 'lucide-react';
import { Avatar } from '../../design-system/components/Avatar';
import { Button } from '../../design-system/components/Button';
import { CountryFlag } from '../../design-system/components/CountryFlag';
import {
  CraftArenaEmblem,
  CraftFriendsEmblem,
  CraftGameEmblem,
  CraftGiftChestEmblem,
  CraftTrophyEmblem,
} from '../../design-system/components/GameCraftIcons';
import { localRepository } from '../../offline/repositories/localRepository';
import { soundService } from '../../services/audio/soundService';
import { backendAdapter } from '../../services/backend/backendAdapter';
import { hapticService } from '../../services/haptics/hapticService';
import { ACHIEVEMENT_CATALOG } from '../../shared/constants/achievements';
import { COIN_ECONOMY } from '../../shared/constants/economy';
import {
  GAME_CATALOG,
  HOME_HERO_ART,
  UPCOMING_GAME_SLOTS,
} from '../../shared/constants/games';
import { GAME_VISUAL_THEMES } from '../../shared/constants/gameTheme';
import type {
  GameId,
  GameStatsRecord,
  MatchHistoryRecord,
  NavDestination,
  OnlineAvailabilityStatus,
  PlayerProfile,
  UserAchievementState,
  WalletSnapshot,
} from '../../shared/types/domain';
import { AchievementBadgeIcon } from '../achievements/AchievementBadgeIcon';

interface HomeDashboardProps {
  profile: PlayerProfile;
  wallet: WalletSnapshot | null;
  gameStats: GameStatsRecord[];
  achievements: UserAchievementState[];
  pendingSyncCount: number;
  onSelectGame: (gameId: GameId) => void;
  onNavigate: (dest: NavDestination) => void;
  onClaimDaily: () => Promise<{ ok: boolean; message: string }>;
}

export function HomeDashboard({
  profile,
  wallet,
  gameStats,
  achievements,
  onSelectGame,
  onNavigate,
  onClaimDaily,
}: HomeDashboardProps) {
  const [failedCardImages, setFailedCardImages] = useState<Record<string, boolean>>({});
  const [loadedCardImages, setLoadedCardImages] = useState<Record<string, boolean>>({});
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [recentMatches, setRecentMatches] = useState<MatchHistoryRecord[]>([]);
  const [onlineAvailability, setOnlineAvailability] =
    useState<OnlineAvailabilityStatus | null>(null);
  const [claimingDaily, setClaimingDaily] = useState(false);
  const [dailyNotice, setDailyNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void localRepository.getMatchHistoryPage(1, 3, 'all').then((res) => {
      if (active) setRecentMatches(res.items);
    });
    void backendAdapter.getOnlineAvailability().then((av) => {
      if (active) setOnlineAvailability(av);
    });
    return () => {
      active = false;
    };
  }, [gameStats]);

  const totalMatches = gameStats.reduce((sum, s) => sum + s.matchesPlayed, 0);
  const totalWins = gameStats.reduce((sum, s) => sum + s.wins, 0);
  const bestStreak = gameStats.reduce((max, s) => Math.max(max, s.bestStreak), 0);
  const unlockedAchievements = achievements.filter((a) => a.unlockedAt !== null).length;

  const lastPlayedGameId: GameId = recentMatches[0]?.gameId ?? 'ludo';
  const featuredGame =
    GAME_CATALOG.find((g) => g.id === lastPlayedGameId) ?? GAME_CATALOG[0];

  const getGameSummary = (gameId: GameId) => {
    const records = gameStats.filter((s) => s.gameId === gameId);
    const played = records.reduce((sum, r) => sum + r.matchesPlayed, 0);
    const wins = records.reduce((sum, r) => sum + r.wins, 0);
    return { played, wins };
  };

  const handleOpenGame = (gameId: GameId) => {
    soundService.playClick();
    hapticService.tap();
    onSelectGame(gameId);
  };

  const handleQuickDaily = async () => {
    soundService.playClick();
    hapticService.tap();
    setClaimingDaily(true);
    setDailyNotice(null);
    const res = await onClaimDaily();
    setClaimingDaily(false);
    if (res.ok) {
      soundService.playChime();
      hapticService.success();
    }
    setDailyNotice(res.message);
  };

  const nextBadges = ACHIEVEMENT_CATALOG.map((def) => {
    const st = achievements.find((a) => a.achievementId === def.id);
    const current = st?.currentValue ?? 0;
    const unlocked = Boolean(st?.unlockedAt);
    const pct = Math.min(100, Math.round((current / def.targetValue) * 100));
    return { def, current, unlocked, pct };
  })
    .filter((item) => !item.unlocked)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 2);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Compact Player Pulse & Instant Action Strip (Keeps All 4 Games Above the Fold) */}
      <section className="game-card px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 border-b-[3px] border-b-slate-300/80 dark:border-slate-800 dark:border-b-slate-950 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onNavigate('profile');
            }}
            aria-label="Open player profile and avatar studio"
            className="rounded-full cursor-pointer transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-blue-500 shrink-0"
          >
            <Avatar avatarKey={profile.avatarKey} size="sm" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <CountryFlag countryCode={profile.countryCode} size="xs" />
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                {profile.displayName}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                <Trophy size={11} />
                {totalWins} Wins
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                <Flame size={11} />
                {bestStreak} Streak
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {totalMatches} Played · {unlockedAchievements}/{achievements.length} Badges
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 overflow-x-auto pb-0.5 md:pb-0">
          <button
            type="button"
            disabled={claimingDaily}
            onClick={() => {
              if (wallet?.canClaimDaily) {
                void handleQuickDaily();
              } else {
                soundService.playClick();
                onNavigate('wallet');
              }
            }}
            className={`min-h-[34px] px-2.5 sm:px-3 rounded-xl border border-b-2 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] transition-all ${
              wallet?.canClaimDaily
                ? 'bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-500 border-amber-600 border-b-amber-700 text-slate-950 shadow-xs'
                : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border-slate-200 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 text-slate-700 dark:text-slate-200'
            }`}
          >
            <CraftGiftChestEmblem size={17} className="shrink-0" />
            <span>
              {claimingDaily
                ? 'Claiming...'
                : wallet?.canClaimDaily
                  ? `Daily +${COIN_ECONOMY.DAILY_FREE_REWARD}`
                  : 'Wallet'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onNavigate('online');
            }}
            className="min-h-[34px] px-2.5 sm:px-3 rounded-xl bg-blue-600 hover:bg-blue-500 border border-blue-700 border-b-2 border-b-blue-800 text-white text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] transition-all"
          >
            <CraftArenaEmblem size={16} className="shrink-0" />
            <span>Online</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onNavigate('friends');
            }}
            className="min-h-[34px] px-2.5 sm:px-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 border-b-2 border-b-slate-300 dark:border-slate-700 dark:border-b-slate-950 text-slate-800 dark:text-slate-100 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] transition-all"
          >
            <CraftFriendsEmblem size={16} className="shrink-0" />
            <span>Friends</span>
          </button>
        </div>
      </section>

      {dailyNotice && (
        <div
          role="status"
          className="px-3.5 py-2 rounded-xl bg-amber-500/12 border border-amber-500/35 text-xs font-semibold text-amber-800 dark:text-amber-200"
        >
          {dailyNotice}
        </div>
      )}

      {/* 2. Primary Above-the-Fold 4 Classic Boards Grid (Exact Order: 1. Ludo, 2. Chess, 3. Carrom, 4. Connect 4) */}
      <section aria-labelledby="games-heading">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h2
            id="games-heading"
            className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
          >
            Choose Your Game
          </h2>
          <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            Tap any board to play
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {GAME_CATALOG.map((game) => {
            const stats = getGameSummary(game.id);
            const imgFailed = Boolean(failedCardImages[game.id]);
            const imgLoaded = Boolean(loadedCardImages[game.id]);
            const theme = GAME_VISUAL_THEMES[game.id];

            return (
              <motion.article
                key={game.id}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.985 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                onClick={() => handleOpenGame(game.id)}
                className={`game-card group flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-[#11192a] border border-b-[3px] border-slate-200/90 border-b-slate-300/80 dark:border-slate-800 dark:border-b-slate-950 hover:shadow-lg transition-all cursor-pointer ${theme.hoverBorder}`}
              >
                <div className="relative aspect-[16/10] sm:aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950">
                  {!imgFailed ? (
                    <img
                      src={game.imageUrl}
                      alt={`${game.name} tabletop board`}
                      loading="eager"
                      decoding="async"
                      fetchPriority="high"
                      referrerPolicy="no-referrer"
                      onLoad={() =>
                        setLoadedCardImages((prev) => ({ ...prev, [game.id]: true }))
                      }
                      onError={() =>
                        setFailedCardImages((prev) => ({ ...prev, [game.id]: true }))
                      }
                      className={`w-full h-full object-cover transition-all duration-300 group-hover:scale-[1.06] ${
                        imgLoaded ? 'opacity-100' : 'opacity-85'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center">
                      <CraftGameEmblem gameId={game.id} size={44} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />

                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between gap-1.5 text-white">
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <CraftGameEmblem
                        gameId={game.id}
                        size={24}
                        className="shrink-0 drop-shadow-md"
                      />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold tracking-tight truncate leading-tight">
                          0{game.order}. {game.name}
                        </p>
                        <p className="text-[10px] text-white/80 truncate leading-tight">
                          {theme.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] sm:text-[11px] font-mono font-bold tabular-nums text-amber-300 shrink-0">
                      {stats.wins}W
                    </span>
                  </div>
                </div>

                <div className="flex-1 flex flex-col justify-between p-2.5 sm:p-3.5 gap-2">
                  <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 truncate sm:line-clamp-2 sm:whitespace-normal leading-snug">
                    {game.tagline}
                  </p>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenGame(game.id);
                    }}
                    className={`w-full min-h-[36px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${theme.accentButton}`}
                  >
                    <Play size={12} fill="currentColor" />
                    <span>Play {game.name}</span>
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* 3. Featured Spotlight Banner (Placed cleanly below the 4 boards so games always load first) */}
      <section className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        {!heroImgFailed && (
          <img
            src={HOME_HERO_ART}
            alt="BoardVerse featured arena"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/80 to-slate-950/50" />

        <div className="relative z-10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="space-y-1 max-w-xl">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-300 inline-flex items-center gap-1.5">
              <Zap size={12} />
              Quick Continue · 0{featuredGame.order}. {featuredGame.name}
            </p>
            <p className="text-xs sm:text-sm text-slate-100 leading-snug">
              Play offline vs AI, pass-and-play locally, host free 0-coin friend tables, or compete in ranked online queues.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenGame(featuredGame.id)}
              className="min-h-[38px] px-4 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-600 border border-blue-700 border-b-[3px] border-b-blue-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer active:translate-y-[1px] active:border-b transition-all whitespace-nowrap"
            >
              <Play size={13} fill="currentColor" />
              <span>Resume {featuredGame.name}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onNavigate('online');
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <CraftTrophyEmblem size={16} />
              <span>Leaderboard</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4. Recent Matches & Next Trophies Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Recent Matches */}
        <div className="lg:col-span-7 game-card p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              Recent Matches
            </h2>
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onNavigate('profile');
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Full History
            </button>
          </div>

          {recentMatches.length === 0 ? (
            <div className="py-5 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                No matches played yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tap any board above to start offline vs AI or jump into an online room.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentMatches.map((m) => {
                const gameMeta = GAME_CATALOG.find((g) => g.id === m.gameId);
                const netCoins = m.coinsEarned - m.coinsSpent;
                return (
                  <div
                    key={m.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CraftGameEmblem gameId={m.gameId} size={28} className="shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {gameMeta?.name ?? m.gameId} vs{' '}
                          {m.opponentName.replace(/\s+Bot$/i, '')}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                          <span
                            className={`font-bold uppercase ${
                              m.outcome === 'win'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : m.outcome === 'loss'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {m.outcome}
                          </span>
                          {(m.coinsEarned > 0 || m.coinsSpent > 0) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-mono font-bold ${
                                  netCoins >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {netCoins >= 0 ? `+${netCoins}` : netCoins}c
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <Clock size={11} />
                          <span>{Math.max(1, Math.round(m.durationSeconds))}s</span>
                        </p>
                      </div>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenGame(m.gameId)}
                    >
                      Rematch
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Arena & Next Trophy Milestones */}
        <div className="lg:col-span-5 game-card p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CraftTrophyEmblem size={22} />
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Next Trophies
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onNavigate('achievements');
              }}
              className="text-xs font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
            >
              Trophy Case
            </button>
          </div>

          <div className="space-y-3">
            {nextBadges.map(({ def, current, pct }) => (
              <div key={def.id} className="flex items-center gap-3">
                <AchievementBadgeIcon
                  achievementId={def.id}
                  gameId={def.gameId}
                  unlocked={false}
                  size="sm"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                      {def.title}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {current}/{def.targetValue}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium truncate">
              <Radio
                size={13}
                className={
                  onlineAvailability?.isBackendConnected ? 'text-emerald-500 shrink-0' : 'text-amber-500 shrink-0'
                }
              />
              <span className="truncate">
                {onlineAvailability?.statusText ?? 'Checking live arena...'}
              </span>
            </span>
          </div>
        </div>
      </section>

      {/* 5. Future Game Expansion Slots */}
      <section aria-labelledby="upcoming-slots-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="upcoming-slots-heading"
            className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 inline-flex items-center gap-2"
          >
            <Layers size={15} className="text-blue-500" />
            Expansion Slots · Upcoming Games
          </h2>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Modular arena slots ready
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {UPCOMING_GAME_SLOTS.map((slot) => (
            <div
              key={slot.id}
              className={`p-3.5 rounded-2xl bg-gradient-to-br ${slot.accentGradient} bg-white dark:bg-[#11192a] border space-y-1.5`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  0{slot.order}. {slot.name}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-300 shrink-0">
                  {slot.playersLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                {slot.tagline}
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {slot.statusLabel}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
