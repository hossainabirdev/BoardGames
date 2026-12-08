import { beforeEach, describe, expect, it } from 'vitest';
import { localRepository } from '../../src/offline/repositories/localRepository';
import { ACHIEVEMENT_CATALOG } from '../../src/shared/constants/achievements';

describe('BoardVerse Phase 6 Profile, Match History & Progression Polish', () => {
  beforeEach(async () => {
    await localRepository.resetAllLocalData();
  });

  it('validates and persists profile edits and accessibility settings cleanly', async () => {
    await expect(
      localRepository.updateProfile({ username: 'ab' }),
    ).rejects.toThrow(/at least 3/);

    await expect(
      localRepository.updateProfile({ displayName: 'A' }),
    ).rejects.toThrow(/at least 2/);

    const updated = await localRepository.updateProfile({
      displayName: 'Aria Champion',
      username: 'aria_champ_99',
      avatarKey: 'golden_queen',
    });
    expect(updated.displayName).toBe('Aria Champion');
    expect(updated.username).toBe('aria_champ_99');
    expect(updated.avatarKey).toBe('golden_queen');

    const settings = await localRepository.updateSettings({
      themeMode: 'dark',
      reducedMotion: true,
      animationIntensity: 'minimal',
    });
    expect(settings.themeMode).toBe('dark');
    expect(settings.reducedMotion).toBe(true);
    expect(settings.animationIntensity).toBe('minimal');
  });

  it('unlocks cross-game progression and comeback achievements while keeping online-only milestones locked', async () => {
    const games: Array<'ludo' | 'chess' | 'carrom' | 'connect4'> = [
      'ludo',
      'chess',
      'carrom',
      'connect4',
    ];

    let allUnlockedIds: string[] = [];
    for (let i = 0; i < games.length; i++) {
      const res = await localRepository.recordCompletedMatch({
        gameId: games[i],
        mode: 'offline_ai',
        matchFormat: 'standard',
        opponentName: 'Alex Bot',
        opponentIsBot: true,
        aiDifficulty: 'hard',
        outcome: 'win',
        durationSeconds: 90 + i * 15,
        endedAt: 1_700_000_000_000 + i * 60_000,
        wasComebackWin: i === 2,
      });
      allUnlockedIds = [...allUnlockedIds, ...res.newlyUnlockedAchievementIds];
    }

    expect(allUnlockedIds).toContain('general_first_victory');
    expect(allUnlockedIds).toContain('general_consistent_player');
    expect(allUnlockedIds).toContain('general_comeback_winner');
    expect(allUnlockedIds).toContain('ludo_beginner');
    expect(allUnlockedIds).toContain('chess_beginner');
    expect(allUnlockedIds).toContain('carrom_beginner');
    expect(allUnlockedIds).toContain('connect4_beginner');

    const states = await localRepository.getAchievementsState();
    for (const def of ACHIEVEMENT_CATALOG.filter((a) => a.requiresHumanOnline)) {
      const st = states.find((s) => s.achievementId === def.id);
      expect(st?.unlockedAt).toBeNull();
      expect(st?.currentValue).toBe(0);
    }
  });

  it('paginates match history chronologically and filters cleanly by game', async () => {
    for (let i = 0; i < 11; i++) {
      await localRepository.recordCompletedMatch({
        gameId: i % 2 === 0 ? 'ludo' : 'connect4',
        mode: i % 3 === 0 ? 'pass_and_play' : 'offline_ai',
        matchFormat: i % 2 === 0 ? '2p' : 'standard',
        opponentName: i % 3 === 0 ? 'Player 2' : 'David Bot',
        opponentIsBot: i % 3 !== 0,
        aiDifficulty: i % 3 !== 0 ? 'medium' : undefined,
        outcome: i % 4 === 0 ? 'loss' : 'win',
        durationSeconds: 65 + i,
        endedAt: 1_700_000_000_000 + i * 10_000,
      });
    }

    const page1 = await localRepository.getMatchHistoryPage(1, 8, 'all');
    const page2 = await localRepository.getMatchHistoryPage(2, 8, 'all');
    expect(page1.totalCount).toBe(11);
    expect(page1.totalPages).toBe(2);
    expect(page1.items.length).toBe(8);
    expect(page2.items.length).toBe(3);
    // Reverse chronological order
    expect(page1.items[0].endedAt).toBeGreaterThan(page2.items[0].endedAt);

    const ludoOnly = await localRepository.getMatchHistoryPage(1, 8, 'ludo');
    expect(ludoOnly.totalCount).toBe(6);
    expect(ludoOnly.items.every((m) => m.gameId === 'ludo')).toBe(true);
  });
});
