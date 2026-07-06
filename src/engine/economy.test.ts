import { describe, expect, it } from 'vitest';
import { COST_GROWTH } from './constants';
import { GENERATORS } from './content/generators';
import { UPGRADES } from './content/upgrades';
import { bulkCost, clickPower, generatorCost, maxAffordable, productionPerSec } from './economy';
import type { GeneratorId } from './types';

function gens(overrides: Partial<Record<GeneratorId, number>> = {}): Record<GeneratorId, number> {
  const result = {} as Record<GeneratorId, number>;
  for (const g of GENERATORS) result[g.id] = overrides[g.id] ?? 0;
  return result;
}

describe('generatorCost', () => {
  it('costs the base price when none are owned', () => {
    for (const g of GENERATORS) {
      expect(generatorCost(g.id, 0)).toBe(g.baseCost);
    }
  });

  it('grows by COST_GROWTH per unit owned, rounded up', () => {
    expect(generatorCost('drone', 1)).toBe(Math.ceil(15 * COST_GROWTH));
    expect(generatorCost('drone', 2)).toBe(Math.ceil(15 * COST_GROWTH ** 2));
    expect(generatorCost('station', 5)).toBe(Math.ceil(50_000 * COST_GROWTH ** 5));
  });

  it('is monotonically non-decreasing', () => {
    for (const g of GENERATORS) {
      for (let owned = 0; owned < 40; owned++) {
        expect(generatorCost(g.id, owned + 1)).toBeGreaterThanOrEqual(generatorCost(g.id, owned));
      }
    }
  });
});

describe('bulkCost', () => {
  it('equals the sum of buying units one at a time', () => {
    for (const [owned, qty] of [
      [0, 1],
      [0, 10],
      [7, 3],
      [23, 10],
    ] as const) {
      let manual = 0;
      for (let i = 0; i < qty; i++) manual += generatorCost('drone', owned + i);
      expect(bulkCost('drone', owned, qty)).toBe(manual);
    }
  });

  it('is zero for zero quantity', () => {
    expect(bulkCost('drone', 5, 0)).toBe(0);
  });
});

describe('maxAffordable', () => {
  it('returns the largest n whose bulk cost fits in the bank', () => {
    for (const owned of [0, 7, 23]) {
      for (const bank of [0, 14, 15, 16, 999, 12_345, 9_999_999]) {
        const n = maxAffordable('drone', owned, bank);
        expect(bulkCost('drone', owned, n)).toBeLessThanOrEqual(bank);
        expect(bulkCost('drone', owned, n + 1)).toBeGreaterThan(bank);
      }
    }
  });

  it('returns 0 when even one unit is unaffordable', () => {
    expect(maxAffordable('wormhole', 0, 100)).toBe(0);
  });
});

describe('productionPerSec', () => {
  it('is zero with no generators', () => {
    expect(productionPerSec(gens())).toBe(0);
  });

  it('sums each generator count times its base production', () => {
    expect(productionPerSec(gens({ drone: 2 }))).toBeCloseTo(1);
    expect(productionPerSec(gens({ drone: 4, rig: 3, dyson: 1 }))).toBeCloseTo(
      4 * 0.5 + 3 * 10 + 1 * 1_300,
    );
  });
});

describe('clickPower', () => {
  it('is 1 with no upgrades', () => {
    expect(clickPower([])).toBe(1);
  });

  it('multiplies owned upgrade multipliers', () => {
    expect(clickPower(['glove'])).toBe(2);
    expect(clickPower(['glove', 'pick'])).toBe(4);
  });

  it('reaches 450 with the full catalog', () => {
    expect(clickPower(UPGRADES.map((u) => u.id))).toBeCloseTo(450);
  });
});
