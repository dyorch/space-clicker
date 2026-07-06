import { describe, expect, it } from 'vitest';
import { GOAL, SAVE_KEY } from './constants';
import { SAVE_VERSION, toPersisted } from './save/schema';
import { encodeSave, persistSave } from './save/storage';
import { createInitialState } from './state';
import { Game } from './game';
import { memStorage } from './testing';
import type { GameEvent, GameState } from './types';

const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime();

function newGame(options: ConstructorParameters<typeof Game>[0] = {}): Game {
  return new Game({ storage: null, now: () => NOW, ...options });
}

/** Builds an importable save string from a mutated initial state. */
function craftSave(mutate: (state: GameState) => void): string {
  const state = createInitialState(0);
  mutate(state);
  return encodeSave({ version: SAVE_VERSION, savedAt: 0, state: toPersisted(state) });
}

function collectEvents(game: Game, type: GameEvent['type']): GameEvent[] {
  const events: GameEvent[] = [];
  game.events.on(type, (e) => events.push(e));
  return events;
}

describe('clicking', () => {
  it('earns the current click power and tracks stats', () => {
    const game = newGame();
    const clicks = collectEvents(game, 'click');

    expect(game.click()).toBe(1);

    const snap = game.store.getSnapshot();
    expect(snap.stardust).toBe(1);
    expect(snap.stats.totalClicks).toBe(1);
    expect(snap.stats.earnedByClicks).toBe(1);
    expect(clicks).toEqual([{ type: 'click', value: 1 }]);
  });

  it('upgrades multiply click power', () => {
    const game = newGame();
    expect(game.importSave(craftSave((s) => (s.stardust = 100)))).toEqual({ ok: true });
    expect(game.buyUpgrade('glove')).toBe(true);
    expect(game.click()).toBe(2);
  });
});

describe('buying', () => {
  it('buys a generator and production starts ticking', () => {
    const game = newGame();
    for (let i = 0; i < 15; i++) game.click();

    expect(game.buyGenerator('drone', 1)).toBe(true);
    expect(game.store.getSnapshot().stardust).toBe(0);

    game.tick(1);
    // Headless driving: the frame loop normally publishes snapshots.
    game.store.notifyIfDirty();
    const snap = game.store.getSnapshot();
    expect(snap.stardust).toBeCloseTo(0.5);
    expect(snap.stats.earnedByGenerators).toBeCloseTo(0.5);
    expect(snap.stats.maxSps).toBeCloseTo(0.5);
  });

  it('rejects purchases it cannot afford, without side effects', () => {
    const game = newGame();
    expect(game.buyGenerator('drone', 1)).toBe(false);
    expect(game.buyUpgrade('glove')).toBe(false);
    const snap = game.store.getSnapshot();
    expect(snap.stardust).toBe(0);
    expect(snap.generators.drone).toBe(0);
    expect(snap.upgrades).toEqual([]);
  });

  it('buys exact bulk quantities and max', () => {
    const game = newGame();
    game.importSave(craftSave((s) => (s.stardust = 10_000)));

    expect(game.buyGenerator('drone', 10)).toBe(true);
    expect(game.store.getSnapshot().generators.drone).toBe(10);

    expect(game.buyGenerator('drone', 'max')).toBe(true);
    const snap = game.store.getSnapshot();
    expect(snap.generators.drone).toBeGreaterThan(10);
    // Max means max: the next unit must be unaffordable.
    expect(game.buyGenerator('drone', 1)).toBe(false);
  });

  it('never buys the same upgrade twice', () => {
    const game = newGame();
    game.importSave(craftSave((s) => (s.stardust = 1_000)));
    expect(game.buyUpgrade('glove')).toBe(true);
    expect(game.buyUpgrade('glove')).toBe(false);
  });
});

describe('victory', () => {
  it('fires exactly once when lifetime earnings reach the goal', () => {
    const game = newGame();
    const victories = collectEvents(game, 'victory');
    game.importSave(craftSave((s) => (s.stats.totalEarned = GOAL - 1)));
    expect(victories).toHaveLength(0);

    game.click();
    expect(victories).toHaveLength(1);

    game.click();
    game.tick(10);
    expect(victories).toHaveLength(1);

    const snap = game.store.getSnapshot();
    expect(snap.victory.achieved).toBe(true);
    expect(snap.stats.victoryClicks).toBe(1);
    expect(snap.achievements['to-the-stars']).toBeDefined();
  });

  it('spending below the goal cannot un-win (victory metric is lifetime earned)', () => {
    const game = newGame();
    game.importSave(
      craftSave((s) => {
        s.stats.totalEarned = GOAL;
        s.stardust = 500;
      }),
    );
    expect(game.store.getSnapshot().victory.achieved).toBe(true);
    game.buyGenerator('drone', 10);
    expect(game.store.getSnapshot().victory.achieved).toBe(true);
  });

  it('keepPlaying is recorded, and post-victory clicks unlock cant-stop', () => {
    const game = newGame();
    game.importSave(craftSave((s) => (s.stats.totalEarned = GOAL)));
    game.keepPlaying();
    game.click();
    const snap = game.store.getSnapshot();
    expect(snap.victory.keptPlaying).toBe(true);
    expect(snap.achievements['cant-stop']).toBeDefined();
  });
});

describe('persistence', () => {
  it('autosaves on the configured interval', () => {
    const storage = memStorage();
    const game = new Game({ storage, now: () => NOW, autosaveSec: 1 });
    const saves = collectEvents(game, 'saved');

    for (let i = 0; i < 11; i++) game.tick(0.1);

    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
    expect(saves.length).toBeGreaterThanOrEqual(1);
  });

  it('restores state and grants capped offline earnings on load', () => {
    const storage = memStorage();
    const state = createInitialState(0);
    state.generators.drone = 10; // 5/s passive
    persistSave(storage, { version: SAVE_VERSION, savedAt: 0, state: toPersisted(state) });

    const game = new Game({ storage, now: () => 3_600_000 }); // one hour later
    const grant = game.loadFromStorage();

    expect(grant).not.toBeNull();
    expect(grant?.earned).toBeCloseTo(5 * 3_600);
    expect(grant?.capped).toBe(false);

    const snap = game.store.getSnapshot();
    expect(snap.stardust).toBeCloseTo(18_000);
    expect(snap.stats.earnedOffline).toBeCloseTo(18_000);
    expect(snap.stats.largestOfflineGrantSec).toBe(3_600);
    // A one-hour absence is exactly the long-voyage secret achievement.
    expect(snap.achievements['long-voyage']).toBeDefined();
  });

  it('caps offline earnings at 8 hours', () => {
    const storage = memStorage();
    const state = createInitialState(0);
    state.generators.drone = 10;
    persistSave(storage, { version: SAVE_VERSION, savedAt: 0, state: toPersisted(state) });

    const game = new Game({ storage, now: () => 24 * 3_600_000 });
    const grant = game.loadFromStorage();
    expect(grant?.capped).toBe(true);
    expect(grant?.earned).toBeCloseTo(5 * 8 * 3_600);
  });

  it('applies short absences silently (no modal-worthy grant)', () => {
    const storage = memStorage();
    const state = createInitialState(0);
    state.generators.drone = 10;
    persistSave(storage, { version: SAVE_VERSION, savedAt: 0, state: toPersisted(state) });

    const game = new Game({ storage, now: () => 30_000 }); // 30s later
    expect(game.loadFromStorage()).toBeNull();
    expect(game.store.getSnapshot().stardust).toBeCloseTo(150);
  });

  it('reports a corrupt save, keeps a backup and starts fresh', () => {
    const storage = memStorage();
    storage.setItem(SAVE_KEY, '{broken');
    const game = new Game({ storage, now: () => NOW });
    const errors = collectEvents(game, 'saveError');

    expect(game.loadFromStorage()).toBeNull();
    expect(errors).toEqual([{ type: 'saveError', reason: 'corrupt' }]);
    expect(game.store.getSnapshot().stardust).toBe(0);
  });

  it('export/import roundtrips the whole state', () => {
    const game = newGame();
    game.importSave(craftSave((s) => (s.stardust = 777)));
    for (let i = 0; i < 5; i++) game.click();

    const other = newGame();
    expect(other.importSave(game.exportSave())).toEqual({ ok: true });
    expect(other.store.getSnapshot().stardust).toBe(game.store.getSnapshot().stardust);
    expect(other.store.getSnapshot().stats.totalClicks).toBe(5);
  });

  it('rejects garbage imports', () => {
    const game = newGame();
    expect(game.importSave('garbage')).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('reset', () => {
  it('wipes progress but keeps locale and mute settings', () => {
    const game = newGame();
    game.importSave(craftSave((s) => (s.stardust = 5_000)));
    game.setLocale('es');
    game.toggleMute();
    game.click();

    game.reset();

    const snap = game.store.getSnapshot();
    expect(snap.stardust).toBe(0);
    expect(snap.stats.totalClicks).toBe(0);
    expect(snap.achievements).toEqual({});
    expect(snap.settings).toEqual({ locale: 'es', muted: true });
  });
});
