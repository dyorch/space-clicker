import { describe, expect, it } from 'vitest';
import { buildAchievementView, evaluateAchievements } from './achievements';
import { ACHIEVEMENTS, ACHIEVEMENT_MAP } from './content/achievements';
import { Game } from './game';
import { createInitialState } from './state';
import type { AchievementId } from './types';

const NOON = new Date(2026, 5, 15, 12, 0, 0).getTime();
const THREE_AM = new Date(2026, 5, 15, 3, 0, 0).getTime();

function newGame(now: number = NOON): Game {
  return new Game({ storage: null, now: () => now });
}

describe('achievement catalog', () => {
  it('has 27 achievements, 4 of them secret', () => {
    expect(ACHIEVEMENTS).toHaveLength(27);
    expect(ACHIEVEMENTS.filter((a) => a.secret).length).toBe(4);
  });

  it('progress is clamped to the target', () => {
    const state = createInitialState(NOON);
    state.stats.totalClicks = 100;
    const view = buildAchievementView(state, 0, null, NOON);
    expect(ACHIEVEMENT_MAP['itchy-finger'].progress?.(view)).toEqual({ current: 100, target: 250 });

    state.stats.totalClicks = 9_999;
    expect(ACHIEVEMENT_MAP['itchy-finger'].progress?.(buildAchievementView(state, 0, null, NOON)))
      .toEqual({ current: 250, target: 250 });
  });
});

describe('unlock behavior', () => {
  it('unlocks first-contact on the first click and emits exactly once', () => {
    const game = newGame();
    const unlocked: AchievementId[] = [];
    game.events.on('achievementUnlocked', (e) => unlocked.push(e.id));

    game.click();
    game.click();
    game.tick(0.1);

    expect(unlocked.filter((id) => id === 'first-contact')).toHaveLength(1);
    expect(game.store.getSnapshot().achievements['first-contact']).toBe(NOON);
  });

  it('unlocks overdrive on an 8-clicks-in-one-second burst', () => {
    const game = newGame();
    for (let i = 0; i < 8; i++) game.click();
    expect(game.store.getSnapshot().achievements['overdrive']).toBeDefined();
  });

  it('unlocks zen-master after 5 idle minutes with passive production', () => {
    const game = newGame();
    for (let i = 0; i < 15; i++) game.click();
    expect(game.buyGenerator('drone', 1)).toBe(true);

    for (let i = 0; i < 3_010; i++) game.tick(0.1);

    // Headless driving: the frame loop normally publishes snapshots.
    game.store.notifyIfDirty();
    expect(game.store.getSnapshot().achievements['zen-master']).toBeDefined();
  });

  it('does not gift zen-master right after loading an old save', () => {
    // Regression: on load, lastClick resets to "now" — a save with 20 minutes
    // of playtime must still idle a fresh 5 minutes before zen-master pops.
    const game = newGame();
    game.importSave(
      (() => {
        const source = newGame();
        for (let i = 0; i < 15; i++) source.click();
        source.buyGenerator('drone', 1);
        for (let i = 0; i < 12_000; i++) {
          source.tick(0.1); // 20 min of playtime...
          if (i % 2_000 === 0) source.click(); // ...clicking often enough to stay un-zen
        }
        return source.exportSave();
      })(),
    );
    expect(game.store.getSnapshot().achievements['zen-master']).toBeUndefined();

    for (let i = 0; i < 3_010; i++) game.tick(0.1);
    game.store.notifyIfDirty();
    expect(game.store.getSnapshot().achievements['zen-master']).toBeDefined();
  });

  it('unlocks night-shift only when playing before 5 AM', () => {
    const night = newGame(THREE_AM);
    night.click();
    expect(night.store.getSnapshot().achievements['night-shift']).toBeDefined();

    const day = newGame(NOON);
    day.click();
    expect(day.store.getSnapshot().achievements['night-shift']).toBeUndefined();
  });

  it('unlocks speedrunner only for victories under 25 minutes of play', () => {
    const fast = createInitialState(NOON);
    fast.victory = { achieved: true, keptPlaying: false };
    fast.stats.victoryPlayTimeSec = 1_200;
    expect(evaluateAchievements(buildAchievementView(fast, 0, null, NOON), {})).toContain(
      'speedrunner',
    );

    const slow = createInitialState(NOON);
    slow.victory = { achieved: true, keptPlaying: false };
    slow.stats.victoryPlayTimeSec = 1_600;
    expect(evaluateAchievements(buildAchievementView(slow, 0, null, NOON), {})).not.toContain(
      'speedrunner',
    );
  });

  it('never re-evaluates an already unlocked achievement', () => {
    const state = createInitialState(NOON);
    state.stats.totalClicks = 1;
    const view = buildAchievementView(state, 0, null, NOON);

    expect(evaluateAchievements(view, {})).toContain('first-contact');
    expect(evaluateAchievements(view, { 'first-contact': 123 })).not.toContain('first-contact');
  });
});
