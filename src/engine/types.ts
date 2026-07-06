export type Locale = 'en' | 'es' | 'fr';

export type GeneratorId =
  | 'drone'
  | 'array'
  | 'rig'
  | 'lunar'
  | 'station'
  | 'dyson'
  | 'wormhole';

export type UpgradeId =
  | 'glove'
  | 'pick'
  | 'drill'
  | 'ion'
  | 'quantum'
  | 'singularity'
  | 'gauntlet';

export type AchievementId =
  | 'first-contact'
  | 'itchy-finger'
  | 'click-machine'
  | 'carpal-cosmonaut'
  | 'stardust-novice'
  | 'dust-collector'
  | 'nebula-baron'
  | 'hoarder'
  | 'first-recruit'
  | 'drone-swarm'
  | 'supply-chain'
  | 'industrial-complex'
  | 'star-harvester'
  | 'one-of-everything'
  | 'tooling-up'
  | 'power-clicker'
  | 'golden-fingers'
  | 'quick-start'
  | 'sprinter'
  | 'speedrunner'
  | 'overdrive'
  | 'night-shift'
  | 'zen-master'
  | 'cant-stop'
  | 'long-voyage'
  | 'to-the-stars'
  | 'galaxy-brain';

export interface GameStats {
  totalClicks: number;
  /** Lifetime stardust earned — the victory metric (spending never decreases it). */
  totalEarned: number;
  earnedByClicks: number;
  earnedByGenerators: number;
  earnedOffline: number;
  /** Active (ticked) play time only — offline gaps do not count. */
  playTimeSec: number;
  /** Epoch ms of the first launch of this run. */
  startedAt: number;
  /** Peak passive production per second. */
  maxSps: number;
  /** Best rolling-1s click burst. */
  maxClicksPerSec: number;
  victoryPlayTimeSec: number | null;
  victoryClicks: number | null;
  clickedPostVictory: boolean;
  largestOfflineGrantSec: number;
}

export interface GameState {
  /** Current balance. Fractional (passive income accrues per tick); the UI floors it. */
  stardust: number;
  generators: Record<GeneratorId, number>;
  upgrades: UpgradeId[];
  /** Unlocked achievements: id -> unlockedAt (epoch ms). */
  achievements: Partial<Record<AchievementId, number>>;
  stats: GameStats;
  victory: { achieved: boolean; keptPlaying: boolean };
  settings: { locale: Locale; muted: boolean };
}

/** Minimal localStorage-compatible interface, injectable for tests. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface OfflineGrant {
  earned: number;
  /** Real elapsed seconds since the last save. */
  elapsedSec: number;
  /** Elapsed seconds actually credited (after clamping and the 8h cap). */
  effectiveSec: number;
  capped: boolean;
}

export type GameEvent =
  | { type: 'click'; value: number }
  | { type: 'purchase'; kind: 'generator' | 'upgrade'; id: string; qty: number }
  | { type: 'achievementUnlocked'; id: AchievementId }
  | {
      type: 'victory';
      summary: { playTimeSec: number; totalClicks: number; maxSps: number };
    }
  | { type: 'offlineEarnings'; grant: OfflineGrant }
  | { type: 'saved'; at: number }
  | { type: 'saveError'; reason: 'corrupt' | 'quota' }
  | { type: 'reset' };
