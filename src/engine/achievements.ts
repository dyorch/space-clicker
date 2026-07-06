import { ACHIEVEMENTS, type AchievementView } from './content/achievements';
import { clickPower, productionPerSec } from './economy';
import { GENERATORS } from './content/generators';
import type { AchievementId, GameState } from './types';

export function buildAchievementView(
  state: Readonly<GameState>,
  clicksInLastSecond: number,
  lastClickPlayTime: number | null,
  now: number,
): AchievementView {
  let totalGenerators = 0;
  for (const g of GENERATORS) totalGenerators += state.generators[g.id];
  return {
    state,
    derived: {
      sps: productionPerSec(state.generators),
      clickPower: clickPower(state.upgrades),
      totalGenerators,
      clicksInLastSecond,
      secondsSinceLastClick:
        lastClickPlayTime === null
          ? state.stats.playTimeSec
          : state.stats.playTimeSec - lastClickPlayTime,
    },
    now,
  };
}

/** Returns ids that just unlocked. Already-unlocked ids are never re-evaluated. */
export function evaluateAchievements(
  view: AchievementView,
  unlocked: Readonly<Partial<Record<AchievementId, number>>>,
): AchievementId[] {
  const newly: AchievementId[] = [];
  for (const def of ACHIEVEMENTS) {
    if (unlocked[def.id] !== undefined) continue;
    if (def.isUnlocked(view)) newly.push(def.id);
  }
  return newly;
}
