import { describe, expect, it } from 'vitest';
import { GENERATORS } from './content/generators';
import { UPGRADES } from './content/upgrades';
import { clickPower, generatorCost, productionPerSec } from './economy';
import { Game } from './game';

/**
 * Balance simulation — the pacing contract of the game, enforced in CI.
 *
 * A bot plays the real Game class (no mocks: real ticks, real purchases, real
 * victory detection) clicking at a fixed human-plausible rate and following a
 * "greedy with savings" policy: every candidate purchase is scored by
 *
 *   score = time-to-afford + payback = max(0, (cost - bank) / income) + cost / ΔSPS
 *
 * and the bot buys the best-scored candidate as soon as it can. Unlike a naive
 * "best value among affordable" policy, this one knows how to save up for
 * big-ticket generators, which is how humans close the run.
 *
 * If a content tweak ever pushes the 1M goal outside the 15-35 minute window
 * for an active player, this test fails and the catalog must be re-tuned.
 */

const TICK = 0.1;
const MAX_SIM_SEC = 45 * 60;
const FIXED_NOW = new Date(2026, 5, 15, 12, 0, 0).getTime();

interface SimResult {
  won: boolean;
  victoryTimeSec: number;
  victoryEvents: number;
  maxSpsAtVictory: number;
  firstPurchaseAt: number;
  maxPurchaseGapFirst10Min: number;
}

function simulate(cps: number): SimResult {
  const game = new Game({ storage: null, now: () => FIXED_NOW });

  let victoryEvents = 0;
  let victoryTimeSec = Infinity;
  let maxSpsAtVictory = 0;
  game.events.on('victory', (e) => {
    victoryEvents += 1;
    victoryTimeSec = e.summary.playTimeSec;
    maxSpsAtVictory = e.summary.maxSps;
  });

  let t = 0;
  let clickDebt = 0;
  let firstPurchaseAt = Infinity;
  let lastPurchaseAt = 0;
  let maxGap = 0;

  while (victoryEvents === 0 && t < MAX_SIM_SEC) {
    game.tick(TICK);
    t += TICK;

    // Clicks modeled discretely at the target rate.
    clickDebt += cps * TICK;
    while (clickDebt >= 1) {
      game.click();
      clickDebt -= 1;
    }

    // Buy every affordable best-scored candidate this tick.
    for (;;) {
      game.store.notifyIfDirty();
      const snap = game.store.getSnapshot();
      const bank = snap.stardust;
      const passiveSps = productionPerSec(snap.generators);
      const clickSps = cps * clickPower(snap.upgrades);
      const income = Math.max(passiveSps + clickSps, 0.1);

      let bestCost = Infinity;
      let bestScore = Infinity;
      let buyBest: (() => boolean) | null = null;

      for (const g of GENERATORS) {
        const cost = generatorCost(g.id, snap.generators[g.id]);
        const score = Math.max(0, (cost - bank) / income) + cost / g.baseProd;
        if (score < bestScore) {
          bestScore = score;
          bestCost = cost;
          buyBest = () => game.buyGenerator(g.id, 1);
        }
      }
      for (const u of UPGRADES) {
        if (snap.upgrades.includes(u.id)) continue;
        const deltaSps = clickSps * (u.multiplier - 1);
        const score = Math.max(0, (u.cost - bank) / income) + u.cost / deltaSps;
        if (score < bestScore) {
          bestScore = score;
          bestCost = u.cost;
          buyBest = () => game.buyUpgrade(u.id);
        }
      }

      if (!buyBest || bestCost > bank || !buyBest()) break;
      if (firstPurchaseAt === Infinity) firstPurchaseAt = t;
      if (t <= 600) maxGap = Math.max(maxGap, t - lastPurchaseAt);
      lastPurchaseAt = t;
    }
  }

  // Keep playing a minute past the end: victory must never re-fire.
  for (let i = 0; i < 600; i++) game.tick(TICK);

  return {
    won: victoryEvents > 0,
    victoryTimeSec,
    victoryEvents,
    maxSpsAtVictory,
    firstPurchaseAt,
    maxPurchaseGapFirst10Min: maxGap,
  };
}

describe('balance simulation (greedy bot)', () => {
  // Robustness matrix: slower and faster clickers must all land in the window.
  it.each([[4.0], [4.5], [5.0]])('reaches 1M in 15-35 minutes at %s clicks/sec', (cps) => {
    const result = simulate(cps);
    // Surfaced in CI logs so pacing drift is visible at a glance.
    console.info(
      `[balance] ${cps} cps -> victory at ${(result.victoryTimeSec / 60).toFixed(1)} min, ` +
        `peak ${Math.round(result.maxSpsAtVictory)}/s passive`,
    );

    expect(result.won).toBe(true);
    expect(result.victoryTimeSec, `victory at ${(result.victoryTimeSec / 60).toFixed(1)} min`)
      .toBeGreaterThanOrEqual(15 * 60);
    expect(result.victoryTimeSec, `victory at ${(result.victoryTimeSec / 60).toFixed(1)} min`)
      .toBeLessThanOrEqual(35 * 60);
    expect(result.victoryEvents).toBe(1);
  });

  it('the early game is alive: first purchase lands within 30 seconds', () => {
    expect(simulate(4.5).firstPurchaseAt).toBeLessThanOrEqual(30);
  });

  it('no dead stretches: purchase gaps in the first 10 minutes stay under 90s', () => {
    expect(simulate(4.5).maxPurchaseGapFirst10Min).toBeLessThanOrEqual(90);
  });

  it('the economy wins the game, not raw clicking: peak passive sps >= 1000 at victory', () => {
    expect(simulate(4.5).maxSpsAtVictory).toBeGreaterThanOrEqual(1_000);
  });
});
