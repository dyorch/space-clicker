import { GENERATORS } from './content/generators';
import type { GameState, GeneratorId } from './types';

export function createInitialState(
  now: number,
  settings?: Partial<GameState['settings']>,
): GameState {
  const generators = {} as Record<GeneratorId, number>;
  for (const g of GENERATORS) generators[g.id] = 0;
  return {
    stardust: 0,
    generators,
    upgrades: [],
    achievements: {},
    stats: {
      totalClicks: 0,
      totalEarned: 0,
      earnedByClicks: 0,
      earnedByGenerators: 0,
      earnedOffline: 0,
      playTimeSec: 0,
      startedAt: now,
      maxSps: 0,
      maxClicksPerSec: 0,
      victoryPlayTimeSec: null,
      victoryClicks: null,
      clickedPostVictory: false,
      largestOfflineGrantSec: 0,
    },
    victory: { achieved: false, keptPlaying: false },
    settings: { locale: 'en', muted: false, ...settings },
  };
}
