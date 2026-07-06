import { useState } from 'react';
import { GENERATORS } from '../../engine/content/generators';
import { UPGRADES } from '../../engine/content/upgrades';
import { ACHIEVEMENTS } from '../../engine/content/achievements';
import { useGameSelector, useT } from '../hooks/useGame';
import { AchievementsPanel } from './AchievementsPanel';
import { GeneratorRow } from './GeneratorRow';
import { UpgradeRow } from './UpgradeRow';

type Tab = 'generators' | 'upgrades' | 'achievements';
export type BuyQty = 1 | 10 | 'max';

export function Shop() {
  const t = useT();
  const [tab, setTab] = useState<Tab>('generators');
  const unlockedCount = useGameSelector((s) => Object.keys(s.achievements).length);

  const tabs: { id: Tab; label: string; badge?: string }[] = [
    { id: 'generators', label: t('tabs.generators') },
    { id: 'upgrades', label: t('tabs.upgrades') },
    {
      id: 'achievements',
      label: t('tabs.achievements'),
      badge: `${unlockedCount}/${ACHIEVEMENTS.length}`,
    },
  ];

  return (
    <section className="flex h-full min-h-0 flex-col">
      <div role="tablist" className="flex shrink-0 gap-1 border-b border-space-700 px-3 pt-3">
        {tabs.map(({ id, label, badge }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-11 flex-1 rounded-t-lg px-2 text-sm font-semibold transition-colors ${
              tab === id
                ? 'bg-space-700 text-slate-100'
                : 'text-slate-400 hover:bg-space-800 hover:text-slate-200'
            }`}
          >
            {label}
            {badge && (
              <span className="ml-1.5 rounded-full bg-space-950/60 px-1.5 py-0.5 text-[10px] text-nebula-300 tabular-nums">
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {tab === 'generators' && <GeneratorsTab />}
        {tab === 'upgrades' && <UpgradesTab />}
        {tab === 'achievements' && <AchievementsPanel />}
      </div>
    </section>
  );
}

function GeneratorsTab() {
  const t = useT();
  const [qty, setQty] = useState<BuyQty>(1);
  // Rows reveal once you have earned half their base cost; the next hidden
  // tier shows as a mystery silhouette. totalEarned only grows, so rows never
  // disappear again.
  const visibleCount = useGameSelector((s) => {
    let count = 0;
    for (const g of GENERATORS) if (s.stats.totalEarned >= g.baseCost * 0.5) count += 1;
    return count;
  });

  const qtys: { value: BuyQty; label: string }[] = [
    { value: 1, label: t('shop.qty1') },
    { value: 10, label: t('shop.qty10') },
    { value: 'max', label: t('shop.qtyMax') },
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end gap-1" role="group" aria-label={t('shop.buy')}>
        {qtys.map(({ value, label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={qty === value}
            onClick={() => setQty(value)}
            className={`min-h-9 rounded-md px-3 text-xs font-bold transition-colors ${
              qty === value
                ? 'bg-nebula-600 text-white'
                : 'bg-space-800 text-slate-400 hover:bg-space-700 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        {GENERATORS.slice(0, Math.max(visibleCount, 1)).map((def) => (
          <GeneratorRow key={def.id} def={def} qty={qty} />
        ))}
        {visibleCount < GENERATORS.length && <MysteryRow />}
      </ul>
    </div>
  );
}

function UpgradesTab() {
  const visibleCount = useGameSelector((s) => {
    let count = 0;
    for (const u of UPGRADES) if (s.stats.totalEarned >= u.cost * 0.5) count += 1;
    return count;
  });

  return (
    <ul className="flex flex-col gap-2">
      {UPGRADES.slice(0, Math.max(visibleCount, 1)).map((def) => (
        <UpgradeRow key={def.id} def={def} />
      ))}
      {visibleCount < UPGRADES.length && <MysteryRow />}
    </ul>
  );
}

function MysteryRow() {
  const t = useT();
  return (
    <li className="flex items-center gap-3 rounded-xl border border-dashed border-space-600 bg-space-900/40 px-3 py-3 text-slate-500">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-space-800 text-xl">
        ❔
      </span>
      <div>
        <div className="font-semibold tracking-widest">???</div>
        <div className="text-xs">{t('shop.mystery')}</div>
      </div>
    </li>
  );
}
