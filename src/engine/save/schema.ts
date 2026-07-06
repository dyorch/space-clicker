import { z } from 'zod';
import { ACHIEVEMENT_MAP } from '../content/achievements';
import { GENERATORS } from '../content/generators';
import { UPGRADE_MAP } from '../content/upgrades';
import type { AchievementId, GameState, GeneratorId, UpgradeId } from '../types';

export const SAVE_VERSION = 1;

const statsSchema = z.object({
  totalClicks: z.number().int().nonnegative(),
  totalEarned: z.number().finite().nonnegative(),
  earnedByClicks: z.number().finite().nonnegative(),
  earnedByGenerators: z.number().finite().nonnegative(),
  earnedOffline: z.number().finite().nonnegative(),
  playTimeSec: z.number().finite().nonnegative(),
  startedAt: z.number().finite(),
  maxSps: z.number().finite().nonnegative(),
  maxClicksPerSec: z.number().finite().nonnegative(),
  victoryPlayTimeSec: z.number().finite().nonnegative().nullable(),
  victoryClicks: z.number().int().nonnegative().nullable(),
  clickedPostVictory: z.boolean(),
  largestOfflineGrantSec: z.number().finite().nonnegative(),
});

/**
 * Persisted ids are plain strings on purpose: content can be renamed/removed in
 * future versions and an old save must still parse. Unknown ids are dropped on
 * hydration (fromPersisted) instead of bricking the save.
 */
const persistedStateV1 = z.object({
  stardust: z.number().finite().nonnegative(),
  generators: z.record(z.string(), z.number().int().nonnegative()),
  upgrades: z.array(z.string()),
  achievements: z.record(z.string(), z.number().finite()),
  stats: statsSchema,
  victory: z.object({ achieved: z.boolean(), keptPlaying: z.boolean() }),
  settings: z.object({ locale: z.enum(['en', 'es', 'fr']), muted: z.boolean() }),
});

export const saveFileSchema = z.object({
  version: z.literal(SAVE_VERSION),
  savedAt: z.number().finite(),
  state: persistedStateV1,
});

export type PersistedState = z.infer<typeof persistedStateV1>;
export type SaveFile = z.infer<typeof saveFileSchema>;

export function toPersisted(state: Readonly<GameState>): PersistedState {
  return {
    stardust: state.stardust,
    generators: { ...state.generators },
    upgrades: [...state.upgrades],
    achievements: { ...state.achievements },
    stats: { ...state.stats },
    victory: { ...state.victory },
    settings: { ...state.settings },
  };
}

/** Hydrate a validated save into a GameState, dropping ids the catalogs no longer know. */
export function fromPersisted(p: PersistedState): GameState {
  const generators = {} as Record<GeneratorId, number>;
  for (const g of GENERATORS) generators[g.id] = p.generators[g.id] ?? 0;

  const upgrades = [...new Set(p.upgrades.filter((u): u is UpgradeId => u in UPGRADE_MAP))];

  const achievements: Partial<Record<AchievementId, number>> = {};
  for (const [id, unlockedAt] of Object.entries(p.achievements)) {
    if (id in ACHIEVEMENT_MAP) achievements[id as AchievementId] = unlockedAt;
  }

  return {
    stardust: p.stardust,
    generators,
    upgrades,
    achievements,
    stats: { ...p.stats },
    victory: { ...p.victory },
    settings: { ...p.settings },
  };
}
