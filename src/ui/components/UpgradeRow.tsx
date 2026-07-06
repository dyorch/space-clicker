import type { UpgradeDef } from '../../engine/content/upgrades';
import { formatInt } from '../format';
import { useGame, useGameSelector, useLocale, useT } from '../hooks/useGame';
import type { TranslationKey } from '../../i18n';

export function UpgradeRow({ def }: { def: UpgradeDef }) {
  const game = useGame();
  const t = useT();
  const locale = useLocale();
  const owned = useGameSelector((s) => s.upgrades.includes(def.id));
  const affordable = useGameSelector((s) => s.stardust >= def.cost);

  return (
    <li
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
        owned
          ? 'border-star-400/40 bg-star-400/5'
          : affordable
            ? 'border-space-600 bg-space-800/70'
            : 'border-space-700 bg-space-900/40 opacity-70'
      }`}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-space-950/60 text-2xl">
        {def.icon}
      </span>

      <div className="min-w-0 flex-1">
        <div className="font-semibold text-slate-100">{t(`up.${def.id}.name` as TranslationKey)}</div>
        <p className="truncate text-xs text-slate-400">{t(`up.${def.id}.desc` as TranslationKey)}</p>
        <p className="text-xs text-star-300 tabular-nums">
          {t('shop.clickMultiplier', { n: def.multiplier })}
        </p>
      </div>

      {owned ? (
        <span className="shrink-0 rounded-lg bg-star-400/10 px-3 py-2 text-sm font-bold text-star-300">
          ✓ {t('shop.purchased')}
        </span>
      ) : (
        <button
          type="button"
          aria-disabled={!affordable}
          onClick={() => {
            if (affordable) game.buyUpgrade(def.id);
          }}
          className={`min-h-11 shrink-0 rounded-lg px-3 transition-colors ${
            affordable
              ? 'bg-nebula-600 text-white hover:bg-nebula-500 active:scale-95'
              : 'cursor-not-allowed bg-space-800 text-slate-500'
          }`}
        >
          <span className="block text-[10px] font-semibold uppercase">{t('shop.buy')}</span>
          <span className="block text-sm font-bold tabular-nums">
            ✨ {formatInt(def.cost, locale)}
          </span>
        </button>
      )}
    </li>
  );
}
