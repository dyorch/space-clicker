import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { buildAchievementView } from '../achievements';
import { createInitialState } from '../state';
import { ACHIEVEMENTS } from './achievements';
import { GENERATORS } from './generators';
import { UPGRADES } from './upgrades';

describe('generator catalog', () => {
  it('has unique ids', () => {
    expect(new Set(GENERATORS.map((g) => g.id)).size).toBe(GENERATORS.length);
  });

  it('is sorted by ascending cost with positive production', () => {
    for (let i = 0; i < GENERATORS.length; i++) {
      const g = GENERATORS[i]!;
      expect(g.baseCost).toBeGreaterThan(0);
      expect(g.baseProd).toBeGreaterThan(0);
      if (i > 0) expect(g.baseCost).toBeGreaterThan(GENERATORS[i - 1]!.baseCost);
    }
  });

  it('every generator has a translated name and description', () => {
    for (const g of GENERATORS) {
      expect(en, g.id).toHaveProperty(`gen.${g.id}.name`);
      expect(en, g.id).toHaveProperty(`gen.${g.id}.desc`);
    }
  });
});

describe('upgrade catalog', () => {
  it('has unique ids', () => {
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length);
  });

  it('is sorted by ascending cost with multipliers above 1', () => {
    for (let i = 0; i < UPGRADES.length; i++) {
      const u = UPGRADES[i]!;
      expect(u.cost).toBeGreaterThan(0);
      expect(u.multiplier).toBeGreaterThan(1);
      if (i > 0) expect(u.cost).toBeGreaterThan(UPGRADES[i - 1]!.cost);
    }
  });

  it('every upgrade has a translated name and description', () => {
    for (const u of UPGRADES) {
      expect(en, u.id).toHaveProperty(`up.${u.id}.name`);
      expect(en, u.id).toHaveProperty(`up.${u.id}.desc`);
    }
  });
});

describe('achievement catalog', () => {
  it('has unique ids and icons', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) expect(a.icon.length).toBeGreaterThan(0);
  });

  it('every achievement has a translated name and description', () => {
    for (const a of ACHIEVEMENTS) {
      expect(en, a.id).toHaveProperty(`ach.${a.id}.name`);
      expect(en, a.id).toHaveProperty(`ach.${a.id}.desc`);
    }
  });

  it('progress definitions report sane values from a fresh game', () => {
    const view = buildAchievementView(createInitialState(0), 0, null, 0);
    for (const a of ACHIEVEMENTS) {
      if (!a.progress) continue;
      const { current, target } = a.progress(view);
      expect(target, a.id).toBeGreaterThan(0);
      expect(current, a.id).toBeGreaterThanOrEqual(0);
      expect(current, a.id).toBeLessThanOrEqual(target);
    }
  });
});
