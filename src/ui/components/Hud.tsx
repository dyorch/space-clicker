import { GOAL } from '../../engine/constants';
import { clickPower, productionPerSec } from '../../engine/economy';
import { formatInt, formatRate } from '../format';
import { useGameSelector, useLocale, useT } from '../hooks/useGame';

/**
 * The HUD is split into tiny leaf components on purpose: they are the only
 * parts of the React tree that re-render at tick rate (10 Hz). Everything
 * else bails out via selector equality.
 */
export function Hud() {
  return (
    <header className="relative z-10 flex w-full flex-col items-center gap-2 px-4 pt-5 lg:pt-8">
      <StardustCounter />
      <RateLine />
      <ProgressBar />
    </header>
  );
}

function StardustCounter() {
  const locale = useLocale();
  const t = useT();
  const stardust = useGameSelector((s) => Math.floor(s.stardust));
  return (
    <div className="text-center">
      <div className="text-xs font-semibold tracking-[0.25em] text-nebula-300 uppercase">
        {t('hud.stardust')}
      </div>
      <div className="text-4xl font-bold text-star-300 tabular-nums sm:text-5xl">
        ✨ {formatInt(stardust, locale)}
      </div>
    </div>
  );
}

function RateLine() {
  const locale = useLocale();
  const t = useT();
  const sps = useGameSelector((s) => productionPerSec(s.generators));
  const power = useGameSelector((s) => clickPower(s.upgrades));
  return (
    <p className="text-sm text-slate-400 tabular-nums">
      👆 {t('hud.perClick', { n: formatInt(power, locale) })}
      <span className="mx-2 text-slate-600">·</span>
      🛰️ {t('hud.perSec', { n: formatRate(sps, locale) })}
    </p>
  );
}

function ProgressBar() {
  const locale = useLocale();
  const t = useT();
  // Tenths of a percent — the bar only re-renders when the width would move.
  const permille = useGameSelector((s) =>
    Math.min(1000, Math.floor((s.stats.totalEarned / GOAL) * 1000)),
  );
  const achieved = useGameSelector((s) => s.victory.achieved);
  const label = t('hud.progress', { goal: formatInt(GOAL, locale) });

  return (
    <div className="w-full max-w-md">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(permille / 10)}
        className="h-2.5 w-full overflow-hidden rounded-full border border-space-600 bg-space-800"
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-200 ${
            achieved ? 'from-star-400 to-star-300' : 'from-nebula-600 to-nebula-400'
          }`}
          style={{ width: `${permille / 10}%` }}
        />
      </div>
      <p className="mt-1 text-center text-xs text-slate-500 tabular-nums">
        {achieved ? `🏆 ${t('hud.victoryReached')}` : `${label} — ${(permille / 10).toFixed(1)}%`}
      </p>
    </div>
  );
}
