import { COST_GROWTH } from './constants';
import { GENERATOR_MAP, GENERATORS } from './content/generators';
import { UPGRADE_MAP } from './content/upgrades';
import type { GeneratorId, UpgradeId } from './types';

/** Price of the next unit when `owned` are already owned. */
export function generatorCost(id: GeneratorId, owned: number): number {
  return Math.ceil(GENERATOR_MAP[id].baseCost * COST_GROWTH ** owned);
}

/** Exact price of buying `qty` units one after another (matches what the UI charges). */
export function bulkCost(id: GeneratorId, owned: number, qty: number): number {
  let total = 0;
  for (let i = 0; i < qty; i++) total += generatorCost(id, owned + i);
  return total;
}

/** Largest `n` such that bulkCost(id, owned, n) <= bank. */
export function maxAffordable(id: GeneratorId, owned: number, bank: number): number {
  if (bank < generatorCost(id, owned)) return 0;
  const base = GENERATOR_MAP[id].baseCost * COST_GROWTH ** owned;
  // Closed-form estimate from the geometric series, then adjusted for per-term ceil().
  let n = Math.floor(Math.log(1 + (bank * (COST_GROWTH - 1)) / base) / Math.log(COST_GROWTH));
  n = Math.max(n, 1);
  while (bulkCost(id, owned, n + 1) <= bank) n += 1;
  while (n > 0 && bulkCost(id, owned, n) > bank) n -= 1;
  return n;
}

/** Passive stardust per second. Always derived — never stored. */
export function productionPerSec(generators: Readonly<Record<GeneratorId, number>>): number {
  let sps = 0;
  for (const g of GENERATORS) sps += g.baseProd * generators[g.id];
  return sps;
}

/** Stardust per click. Always derived — never stored. */
export function clickPower(upgrades: readonly UpgradeId[]): number {
  let power = 1;
  for (const id of upgrades) power *= UPGRADE_MAP[id].multiplier;
  return power;
}
