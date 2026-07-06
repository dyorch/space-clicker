import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Game } from '../../engine/game';
import type { GameState, Locale } from '../../engine/types';
import { t, type TranslationKey } from '../../i18n';

const GameContext = createContext<Game | null>(null);

export function GameProvider({ game, children }: { game: Game; children: ReactNode }) {
  return <GameContext.Provider value={game}>{children}</GameContext.Provider>;
}

export function useGame(): Game {
  const game = useContext(GameContext);
  if (!game) throw new Error('useGame must be used inside <GameProvider>');
  return game;
}

/**
 * Subscribe to a slice of game state. The engine publishes at most one
 * snapshot per animation frame; useSyncExternalStore then bails out of
 * re-rendering whenever the selected value is `equals` to the previous one —
 * so a component selecting a primitive only re-renders when that primitive
 * actually changes, not at tick rate.
 *
 * Convention: selectors return primitives. For objects, pass an `equals`.
 */
export function useGameSelector<T>(
  selector: (state: Readonly<GameState>) => T,
  equals: (a: T, b: T) => boolean = Object.is,
): T {
  const game = useGame();
  const cache = useRef<{ value: T } | null>(null);
  const read = () => {
    const next = selector(game.store.getSnapshot());
    if (cache.current && equals(cache.current.value, next)) return cache.current.value;
    cache.current = { value: next };
    return next;
  };
  return useSyncExternalStore(game.store.subscribe, read, read);
}

export function useLocale(): Locale {
  return useGameSelector((s) => s.settings.locale);
}

/** Bound translate function for the current locale. */
export function useT() {
  const locale = useLocale();
  return useMemo(
    () =>
      (key: TranslationKey, params?: Record<string, string | number>): string =>
        t(locale, key, params),
    [locale],
  );
}
