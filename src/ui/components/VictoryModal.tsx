import { GOAL } from '../../engine/constants';
import { formatDuration, formatInt, formatRate } from '../format';
import { useGame, useGameSelector, useLocale, useT } from '../hooks/useGame';

/**
 * Shown when victory is achieved and the player hasn't chosen to keep playing
 * yet — including after a reload, since keptPlaying is persisted.
 */
export function VictoryModal() {
  const game = useGame();
  const t = useT();
  const locale = useLocale();
  const achieved = useGameSelector((s) => s.victory.achieved);
  const keptPlaying = useGameSelector((s) => s.victory.keptPlaying);
  const timeSec = useGameSelector((s) => s.stats.victoryPlayTimeSec ?? 0);
  const clicks = useGameSelector((s) => s.stats.victoryClicks ?? 0);
  const peakSps = useGameSelector((s) => s.stats.maxSps);

  const open = achieved && !keptPlaying;
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label={t('victory.title')}>
      <div className="w-full max-w-md animate-pop rounded-2xl border border-star-400/60 bg-space-800 p-6 text-center shadow-2xl">
        <div className="animate-pulse-slow text-6xl" aria-hidden="true">
          🏆
        </div>
        <h2 className="mt-2 text-2xl font-bold text-star-300">{t('victory.title')}</h2>
        <p className="mt-1 text-slate-300">
          {t('victory.body', { goal: formatInt(GOAL, locale) })}
        </p>

        <dl className="mt-5 grid grid-cols-3 gap-2">
          <Stat label={t('victory.timeToGoal')} value={formatDuration(timeSec)} />
          <Stat label={t('victory.totalClicks')} value={formatInt(clicks, locale)} />
          <Stat label={t('victory.peakSps')} value={`${formatRate(peakSps, locale)}/s`} />
        </dl>

        <button
          type="button"
          autoFocus
          onClick={() => game.keepPlaying()}
          className="mt-6 min-h-11 w-full rounded-xl bg-nebula-600 font-bold text-white transition-colors hover:bg-nebula-500"
        >
          🚀 {t('victory.keepPlaying')}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-space-950/60 px-2 py-3">
      <dt className="text-[10px] font-semibold text-slate-400 uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm font-bold text-slate-100 tabular-nums">{value}</dd>
    </div>
  );
}
