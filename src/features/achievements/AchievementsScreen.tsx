import { useState } from 'react';
import { Award } from 'lucide-react';
import { CraftTrophyEmblem } from '../../design-system/components/GameCraftIcons';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { EmptyState } from '../../design-system/components/StateViews';
import { soundService } from '../../services/audio/soundService';
import { ACHIEVEMENT_CATALOG } from '../../shared/constants/achievements';
import { GAME_CATALOG } from '../../shared/constants/games';
import { GAME_VISUAL_THEMES } from '../../shared/constants/gameTheme';
import type { GameId, UserAchievementState } from '../../shared/types/domain';
import { AchievementBadgeIcon } from './AchievementBadgeIcon';

interface AchievementsScreenProps {
  achievementStates: UserAchievementState[];
}

type AchievementCategoryFilter = 'all' | 'general' | GameId;
type AchievementStatusFilter = 'all' | 'unlocked' | 'in_progress';

export function AchievementsScreen({
  achievementStates,
}: AchievementsScreenProps) {
  const [categoryFilter, setCategoryFilter] =
    useState<AchievementCategoryFilter>('all');
  const [statusFilter, setStatusFilter] =
    useState<AchievementStatusFilter>('all');

  const stateMap = new Map(
    achievementStates.map((s) => [s.achievementId, s]),
  );

  const unlockedCount = achievementStates.filter(
    (s) => s.unlockedAt !== null,
  ).length;
  const overallPct = Math.round(
    (unlockedCount / Math.max(1, ACHIEVEMENT_CATALOG.length)) * 100,
  );

  const filtered = ACHIEVEMENT_CATALOG.filter((item) => {
    const matchesCategory =
      categoryFilter === 'all'
        ? true
        : categoryFilter === 'general'
          ? item.gameId === null
          : item.gameId === categoryFilter;
    if (!matchesCategory) return false;

    const st = stateMap.get(item.id);
    const isUnlocked = st?.unlockedAt !== null && st?.unlockedAt !== undefined;
    if (statusFilter === 'unlocked') return isUnlocked;
    if (statusFilter === 'in_progress') return !isUnlocked;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Trophy Case Hero Progress Card */}
      <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 game-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <CraftTrophyEmblem size={44} className="shrink-0 drop-shadow-xs" />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Trophy Case & Badges</h1>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Unique animated milestones unlocked by verified gameplay and Cloud sign-in.
              </p>
            </div>
          </div>
          <div className="text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400 whitespace-nowrap shrink-0">
            {unlockedCount} / {ACHIEVEMENT_CATALOG.length} Unlocked · {overallPct}%
          </div>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-300"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </section>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SegmentedControl
          ariaLabel="Filter achievements by category"
          value={categoryFilter}
          onChange={(val) => {
            soundService.playClick();
            setCategoryFilter(val);
          }}
          options={[
            { value: 'all', label: 'All' },
            { value: 'general', label: 'General' },
            ...GAME_CATALOG.map((g) => ({
              value: g.id,
              label: `${g.order}. ${g.name}`,
            })),
          ]}
        />

        <SegmentedControl
          ariaLabel="Filter achievements by unlock status"
          value={statusFilter}
          onChange={(val) => {
            soundService.playClick();
            setStatusFilter(val);
          }}
          options={[
            { value: 'all', label: 'All Status' },
            { value: 'unlocked', label: 'Unlocked' },
            { value: 'in_progress', label: 'Locked' },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Award size={22} />}
          title={
            statusFilter === 'unlocked'
              ? 'No Unlocked Achievements Here Yet'
              : 'No Matching Milestones'
          }
          description="Complete matches across Ludo, Chess, Carrom, and Connect 4 to unlock verified milestones."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filtered.map((achievement) => {
            const progress = stateMap.get(achievement.id) ?? {
              achievementId: achievement.id,
              currentValue: 0,
              unlockedAt: null,
              sourceMatchId: null,
            };
            const isUnlocked = progress.unlockedAt !== null;
            const pct = Math.min(
              100,
              Math.round(
                (progress.currentValue / achievement.targetValue) * 100,
              ),
            );
            const gameMeta = achievement.gameId
              ? GAME_CATALOG.find((g) => g.id === achievement.gameId)
              : null;
            const barColor = achievement.gameId
              ? GAME_VISUAL_THEMES[achievement.gameId].barFill
              : 'bg-blue-600';

            return (
              <article
                key={achievement.id}
                className={`p-4 rounded-2xl bg-white dark:bg-[#11192a] border game-card flex flex-col justify-between gap-3 transition-all hover:-translate-y-0.5 ${
                  isUnlocked
                    ? 'border-amber-400/75 dark:border-amber-500/50 shadow-sm'
                    : 'border-slate-200/90 dark:border-slate-800/90'
                }`}
              >
                <div className="flex items-start gap-3">
                  <AchievementBadgeIcon
                    achievementId={achievement.id}
                    gameId={achievement.gameId}
                    unlocked={isUnlocked}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {achievement.title}
                      </h2>
                      <span
                        className={`text-[10px] font-mono font-bold shrink-0 ${
                          isUnlocked
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {isUnlocked ? 'UNLOCKED' : 'LOCKED'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                      {achievement.description}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium">
                        {gameMeta ? gameMeta.name : 'General'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {achievement.requiresHumanOnline
                          ? 'Online Human'
                          : 'AI or Online'}
                      </span>
                      {isUnlocked && progress.unlockedAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {new Date(progress.unlockedAt).toLocaleDateString()}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    <span>Progress</span>
                    <span className="font-semibold">
                      {progress.currentValue} / {achievement.targetValue}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isUnlocked ? 'bg-amber-500' : barColor
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
