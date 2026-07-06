import { buildAchievementView } from '../../engine/achievements';
import { ACHIEVEMENTS, type AchievementDef } from '../../engine/content/achievements';
import { formatInt } from '../format';
import { useGameSelector, useLocale, useT } from '../hooks/useGame';
import type { TranslationKey } from '../../i18n';

export function AchievementsPanel() {
  const t = useT();
  const unlockedCount = useGameSelector((s) => Object.keys(s.achievements).length);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-slate-300 tabular-nums">
        🏅 {t('ach.progressCount', { n: unlockedCount, total: ACHIEVEMENTS.length })}
      </p>
      <ul className="flex flex-col gap-2">
        {ACHIEVEMENTS.map((def) => (
          <AchievementCard key={def.id} def={def} />
        ))}
      </ul>
    </div>
  );
}

function AchievementCard({ def }: { def: AchievementDef }) {
  const t = useT();
  const unlocked = useGameSelector((s) => s.achievements[def.id] !== undefined);

  if (!unlocked && def.secret) {
    return (
      <li className="flex items-center gap-3 rounded-xl border border-space-700 bg-space-900/40 px-3 py-2.5 text-slate-500">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-space-800 text-xl">
          🔒
        </span>
        <div>
          <div className="font-semibold tracking-widest">???</div>
          <div className="text-xs">{t('ach.secret')}</div>
        </div>
      </li>
    );
  }

  return (
    <li
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
        unlocked
          ? 'border-star-400/50 bg-star-400/10'
          : 'border-space-700 bg-space-900/40 opacity-80'
      }`}
    >
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-2xl ${
          unlocked ? 'bg-star-400/15' : 'bg-space-800 grayscale'
        }`}
      >
        {def.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className={`font-semibold ${unlocked ? 'text-star-300' : 'text-slate-300'}`}>
          {t(`ach.${def.id}.name` as TranslationKey)}
        </div>
        <p className="text-xs text-slate-400">{t(`ach.${def.id}.desc` as TranslationKey)}</p>
        {!unlocked && def.progress && <AchievementProgress def={def} />}
      </div>
      {unlocked && <span aria-hidden="true">✅</span>}
    </li>
  );
}

function AchievementProgress({ def }: { def: AchievementDef }) {
  const locale = useLocale();
  // Encoded as a primitive so the bar only re-renders when the floored
  // current value moves.
  const encoded = useGameSelector((s) => {
    const p = def.progress?.(buildAchievementView(s, 0, null, 0));
    return p ? `${Math.floor(p.current)}|${p.target}` : '0|1';
  });
  const [current, target] = encoded.split('|').map(Number) as [number, number];
  const pct = Math.min(100, (current / target) * 100);

  return (
    <div className="mt-1.5">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-space-950/80">
        <div className="h-full rounded-full bg-nebula-500" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
        {formatInt(current, locale)} / {formatInt(target, locale)}
      </p>
    </div>
  );
}
