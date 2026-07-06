import { GOAL } from '../constants';
import type { AchievementId, GameState } from '../types';
import { GENERATORS } from './generators';
import { UPGRADES } from './upgrades';

export type AchievementCategory =
  | 'clicks'
  | 'stardust'
  | 'generators'
  | 'upgrades'
  | 'speed'
  | 'secret'
  | 'victory';

/** Everything a predicate may look at. Pure data — no clocks, no globals. */
export interface AchievementView {
  state: Readonly<GameState>;
  derived: {
    sps: number;
    clickPower: number;
    totalGenerators: number;
    clicksInLastSecond: number;
    secondsSinceLastClick: number;
  };
  /** Epoch ms, injected by the engine so time-of-day achievements are testable. */
  now: number;
}

export interface AchievementProgress {
  current: number;
  target: number;
}

export interface AchievementDef {
  readonly id: AchievementId;
  readonly category: AchievementCategory;
  readonly icon: string;
  /** Secret achievements render as "???" until unlocked. */
  readonly secret?: boolean;
  isUnlocked(view: AchievementView): boolean;
  progress?(view: AchievementView): AchievementProgress;
}

function threshold(
  id: AchievementId,
  category: AchievementCategory,
  icon: string,
  target: number,
  get: (view: AchievementView) => number,
): AchievementDef {
  return {
    id,
    category,
    icon,
    isUnlocked: (view) => get(view) >= target,
    progress: (view) => ({ current: Math.min(get(view), target), target }),
  };
}

/**
 * Built as a literal `satisfies Record<AchievementId, ...>` so adding an id to
 * the union without a definition (or vice versa) is a compile error.
 * Insertion order = display order in the achievements panel.
 */
export const ACHIEVEMENT_MAP = {
  'first-contact': threshold('first-contact', 'clicks', '👆', 1, (v) => v.state.stats.totalClicks),
  'itchy-finger': threshold('itchy-finger', 'clicks', '☝️', 250, (v) => v.state.stats.totalClicks),
  'click-machine': threshold('click-machine', 'clicks', '⚡', 2_500, (v) => v.state.stats.totalClicks),
  'carpal-cosmonaut': threshold('carpal-cosmonaut', 'clicks', '🦾', 7_500, (v) => v.state.stats.totalClicks),

  'stardust-novice': threshold('stardust-novice', 'stardust', '✨', 1_000, (v) => v.state.stats.totalEarned),
  'dust-collector': threshold('dust-collector', 'stardust', '💫', 50_000, (v) => v.state.stats.totalEarned),
  'nebula-baron': threshold('nebula-baron', 'stardust', '🌌', 250_000, (v) => v.state.stats.totalEarned),
  hoarder: threshold('hoarder', 'stardust', '🏦', 100_000, (v) => v.state.stardust),

  'first-recruit': threshold('first-recruit', 'generators', '🤝', 1, (v) => v.derived.totalGenerators),
  'drone-swarm': threshold('drone-swarm', 'generators', '🛸', 20, (v) => v.state.generators.drone),
  'supply-chain': threshold('supply-chain', 'generators', '🏗️', 50, (v) => v.derived.totalGenerators),
  'industrial-complex': threshold('industrial-complex', 'generators', '🏭', 100, (v) => v.derived.totalGenerators),
  'star-harvester': threshold('star-harvester', 'generators', '☀️', 1, (v) => v.state.generators.dyson),
  'one-of-everything': threshold(
    'one-of-everything',
    'generators',
    '🧩',
    GENERATORS.length,
    (v) => GENERATORS.filter((g) => v.state.generators[g.id] >= 1).length,
  ),

  'tooling-up': threshold('tooling-up', 'upgrades', '🔧', 1, (v) => v.state.upgrades.length),
  'power-clicker': threshold('power-clicker', 'upgrades', '🎯', 4, (v) => v.state.upgrades.length),
  'golden-fingers': threshold('golden-fingers', 'upgrades', '🏆', UPGRADES.length, (v) => v.state.upgrades.length),

  'quick-start': {
    id: 'quick-start',
    category: 'speed',
    icon: '🚀',
    isUnlocked: (v) => v.state.stats.totalEarned >= 1_000 && v.state.stats.playTimeSec <= 180,
  },
  sprinter: {
    id: 'sprinter',
    category: 'speed',
    icon: '🏃',
    isUnlocked: (v) => v.state.stats.totalEarned >= 100_000 && v.state.stats.playTimeSec <= 660,
  },
  speedrunner: {
    id: 'speedrunner',
    category: 'speed',
    icon: '⏱️',
    isUnlocked: (v) =>
      v.state.victory.achieved &&
      v.state.stats.victoryPlayTimeSec !== null &&
      v.state.stats.victoryPlayTimeSec <= 1_500,
  },
  overdrive: threshold('overdrive', 'speed', '🔥', 8, (v) =>
    Math.max(v.derived.clicksInLastSecond, v.state.stats.maxClicksPerSec),
  ),

  'night-shift': {
    id: 'night-shift',
    category: 'secret',
    icon: '🌙',
    secret: true,
    isUnlocked: (v) => new Date(v.now).getHours() < 5,
  },
  'zen-master': {
    id: 'zen-master',
    category: 'secret',
    icon: '🧘',
    secret: true,
    isUnlocked: (v) => v.derived.secondsSinceLastClick >= 300 && v.derived.sps > 0,
  },
  'cant-stop': {
    id: 'cant-stop',
    category: 'secret',
    icon: '♾️',
    secret: true,
    isUnlocked: (v) => v.state.stats.clickedPostVictory,
  },
  'long-voyage': {
    id: 'long-voyage',
    category: 'secret',
    icon: '🛌',
    secret: true,
    isUnlocked: (v) => v.state.stats.largestOfflineGrantSec >= 3_600,
  },

  'to-the-stars': {
    id: 'to-the-stars',
    category: 'victory',
    icon: '🌟',
    isUnlocked: (v) => v.state.victory.achieved,
    progress: (v) => ({ current: Math.min(v.state.stats.totalEarned, GOAL), target: GOAL }),
  },
  'galaxy-brain': threshold('galaxy-brain', 'victory', '🧠', 10_000_000, (v) => v.state.stats.totalEarned),
} satisfies Record<AchievementId, AchievementDef>;

export const ACHIEVEMENTS: readonly AchievementDef[] = Object.values(ACHIEVEMENT_MAP);
