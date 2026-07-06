import type { UpgradeId } from '../types';

export interface UpgradeDef {
  readonly id: UpgradeId;
  readonly icon: string;
  readonly cost: number;
  /** Click power is the product of all owned multipliers (base 1). */
  readonly multiplier: number;
}

/** One-time purchases. Cumulative click power: 2, 4, 8, 20, 50, 150, 450. */
export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'glove', icon: '🧤', cost: 100, multiplier: 2 },
  { id: 'pick', icon: '⛏️', cost: 600, multiplier: 2 },
  { id: 'drill', icon: '⚙️', cost: 3_500, multiplier: 2 },
  { id: 'ion', icon: '🔦', cost: 20_000, multiplier: 2.5 },
  { id: 'quantum', icon: '⚛️', cost: 90_000, multiplier: 2.5 },
  { id: 'singularity', icon: '🕳️', cost: 400_000, multiplier: 3 },
  { id: 'gauntlet', icon: '🌟', cost: 1_500_000, multiplier: 3 },
];

export const UPGRADE_MAP: Readonly<Record<UpgradeId, UpgradeDef>> = Object.fromEntries(
  UPGRADES.map((u) => [u.id, u]),
) as Record<UpgradeId, UpgradeDef>;
