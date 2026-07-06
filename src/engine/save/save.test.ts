import { describe, expect, it } from 'vitest';
import { BACKUP_KEY, SAVE_KEY } from '../constants';
import { createInitialState } from '../state';
import { memStorage } from '../testing';
import type { GameState } from '../types';
import { runMigrations, type Migration } from './migrations';
import { SAVE_VERSION, fromPersisted, saveFileSchema, toPersisted, type SaveFile } from './schema';
import { decodeSave, encodeSave, loadSave, parseSave, persistSave } from './storage';

function sampleSave(mutate?: (state: GameState) => void): SaveFile {
  const state = createInitialState(1_000);
  state.stardust = 123.45;
  state.generators.drone = 5;
  state.upgrades.push('glove');
  state.achievements['first-contact'] = 999;
  state.stats.totalClicks = 42;
  state.stats.totalEarned = 500;
  mutate?.(state);
  return { version: SAVE_VERSION, savedAt: 5_000, state: toPersisted(state) };
}

describe('persist/load roundtrip', () => {
  it('loads back exactly what was saved', () => {
    const storage = memStorage();
    const save = sampleSave();
    expect(persistSave(storage, save)).toBe(true);

    const result = loadSave(storage);
    expect(result).toEqual({ kind: 'ok', save });
  });

  it('returns none for an empty storage', () => {
    expect(loadSave(memStorage())).toEqual({ kind: 'none' });
  });

  it('reports quota failures as false', () => {
    const storage = memStorage();
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(persistSave(storage, sampleSave())).toBe(false);
  });
});

describe('corrupt saves', () => {
  it.each([
    ['broken JSON', '{not json'],
    ['wrong shape', '{"version":1,"savedAt":1}'],
    ['future version', JSON.stringify({ ...sampleSave(), version: 99 })],
  ])('%s -> corrupt, and the raw string is backed up', (_name, raw) => {
    const storage = memStorage();
    storage.setItem(SAVE_KEY, raw);

    expect(loadSave(storage)).toEqual({ kind: 'corrupt' });
    expect(storage.getItem(BACKUP_KEY)).toBe(raw);
    // The original is intentionally left in place too, never deleted.
    expect(storage.getItem(SAVE_KEY)).toBe(raw);
  });
});

describe('migrations', () => {
  it('upgrades an old save version step by step before validation', () => {
    const save = sampleSave();
    // Simulate a v0 format where the balance was stored under `dust`.
    const v0: Record<string, unknown> = JSON.parse(JSON.stringify(save));
    const state = v0['state'] as Record<string, unknown>;
    state['dust'] = state['stardust'];
    delete state['stardust'];
    v0['version'] = 0;

    const v0toV1: Migration = {
      from: 0,
      migrate: (raw) => {
        const s = { ...(raw['state'] as Record<string, unknown>) };
        s['stardust'] = s['dust'];
        delete s['dust'];
        return { ...raw, version: 1, state: s };
      },
    };

    const migrated = runMigrations(v0, [v0toV1]);
    const parsed = saveFileSchema.safeParse(migrated);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.state.stardust).toBe(123.45);
  });

  it('leaves the save untouched when no migration matches (validation then rejects it)', () => {
    const v0 = { ...sampleSave(), version: 0 };
    expect(runMigrations(v0, [])).toEqual(v0);
    expect(parseSave(JSON.stringify(v0))).toBeNull();
  });
});

describe('hydration filters unknown content ids', () => {
  it('drops generators, upgrades and achievements the catalogs do not know', () => {
    const save = sampleSave();
    save.state.generators['hacked'] = 9;
    save.state.upgrades.push('cheat', 'glove'); // also a duplicate
    save.state.achievements['fake-achievement'] = 123;

    const state = fromPersisted(save.state);
    expect(state.generators.drone).toBe(5);
    expect(Object.keys(state.generators)).not.toContain('hacked');
    expect(state.upgrades).toEqual(['glove']);
    expect(state.achievements).toEqual({ 'first-contact': 999 });
  });
});

describe('export/import encoding', () => {
  it('roundtrips through the prefixed base64 format', () => {
    const save = sampleSave();
    const encoded = encodeSave(save);
    expect(encoded.startsWith('SC1.')).toBe(true);
    expect(decodeSave(encoded)).toEqual({ ok: true, save });
  });

  it('tolerates surrounding whitespace', () => {
    const save = sampleSave();
    expect(decodeSave(`  ${encodeSave(save)}\n`)).toEqual({ ok: true, save });
  });

  it('rejects text without the prefix as invalid', () => {
    expect(decodeSave('definitely not a save')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects non-base64 payloads as invalid', () => {
    expect(decodeSave('SC1.@@@not-base64@@@')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects well-encoded but invalid saves as corrupt', () => {
    const bogus = 'SC1.' + btoa(JSON.stringify({ version: 99 }));
    expect(decodeSave(bogus)).toEqual({ ok: false, reason: 'corrupt' });
  });
});
