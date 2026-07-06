import type { GeneratorDef } from '../../engine/content/generators';
import { bulkCost, maxAffordable } from '../../engine/economy';
import { formatInt, formatRate } from '../format';
import { useGame, useGameSelector, useLocale, useT } from '../hooks/useGame';
import type { TranslationKey } from '../../i18n';
import type { BuyQty } from './Shop';

interface PurchaseInfo {
  owned: number;
  count: number;
  price: number;
  affordable: boolean;
}

export function GeneratorRow({ def, qty }: { def: GeneratorDef; qty: BuyQty }) {
  const game = useGame();
  const t = useT();
  const locale = useLocale();

  // One selector with a structural equality check: the row re-renders when
  // owned/price/affordability change, not on every 10 Hz snapshot.
  const info = useGameSelector<PurchaseInfo>(
    (s) => {
      const owned = s.generators[def.id];
      const count = qty === 'max' ? Math.max(maxAffordable(def.id, owned, s.stardust), 1) : qty;
      const price = bulkCost(def.id, owned, count);
      return { owned, count, price, affordable: s.stardust >= price };
    },
    (a, b) =>
      a.owned === b.owned &&
      a.count === b.count &&
      a.price === b.price &&
      a.affordable === b.affordable,
  );

  return (
    <li
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
        info.affordable
          ? 'border-space-600 bg-space-800/70'
          : 'border-space-700 bg-space-900/40 opacity-70'
      }`}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-space-950/60 text-2xl">
        {def.icon}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate font-semibold text-slate-100">
            {t(`gen.${def.id}.name` as TranslationKey)}
          </span>
          {info.owned > 0 && (
            <span className="shrink-0 rounded bg-space-950/60 px-1.5 text-xs font-bold text-nebula-300 tabular-nums">
              ×{info.owned}
            </span>
          )}
        </div>
        <p className="truncate text-xs text-slate-400">{t(`gen.${def.id}.desc` as TranslationKey)}</p>
        <p className="text-xs text-nebula-300 tabular-nums">
          {t('shop.perSecEach', { n: formatRate(def.baseProd, locale) })}
        </p>
      </div>

      <button
        type="button"
        aria-disabled={!info.affordable}
        onClick={() => {
          if (info.affordable) game.buyGenerator(def.id, qty);
        }}
        className={`min-h-11 shrink-0 rounded-lg px-3 text-right transition-colors ${
          info.affordable
            ? 'bg-nebula-600 text-white hover:bg-nebula-500 active:scale-95'
            : 'cursor-not-allowed bg-space-800 text-slate-500'
        }`}
      >
        <span className="block text-[10px] font-semibold uppercase">
          {t('shop.buy')} {info.count > 1 ? `×${info.count}` : ''}
        </span>
        <span className="block text-sm font-bold tabular-nums">
          ✨ {formatInt(info.price, locale)}
        </span>
      </button>
    </li>
  );
}
