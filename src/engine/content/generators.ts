import type { GeneratorId } from '../types';

export interface GeneratorDef {
  readonly id: GeneratorId;
  readonly icon: string;
  readonly baseCost: number;
  /** Stardust per second produced by each unit. */
  readonly baseProd: number;
}

/**
 * Balance notes: cost grows 1.15^owned; the production/cost ratio strictly
 * decreases down the list so the economy's compound growth slows enough to land
 * the 1M goal in the 20-30 min window (enforced by balance.sim.test.ts).
 * The wormhole is deliberately priced past the goal — post-victory content.
 */
export const GENERATORS: readonly GeneratorDef[] = [
  { id: 'drone', icon: '🛸', baseCost: 15, baseProd: 0.5 },
  { id: 'array', icon: '🔆', baseCost: 120, baseProd: 2 },
  { id: 'rig', icon: '⛏️', baseCost: 1_100, baseProd: 10 },
  { id: 'lunar', icon: '🌗', baseCost: 7_500, baseProd: 45 },
  { id: 'station', icon: '🛰️', baseCost: 50_000, baseProd: 240 },
  { id: 'dyson', icon: '☀️', baseCost: 350_000, baseProd: 1_300 },
  { id: 'wormhole', icon: '🌀', baseCost: 2_200_000, baseProd: 6_500 },
];

export const GENERATOR_MAP: Readonly<Record<GeneratorId, GeneratorDef>> = Object.fromEntries(
  GENERATORS.map((g) => [g.id, g]),
) as Record<GeneratorId, GeneratorDef>;
