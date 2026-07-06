import type { GameState } from './types';

/**
 * Bridge between the mutable engine state and React's useSyncExternalStore.
 *
 * The engine mutates its state freely; this store rebuilds an immutable
 * snapshot only when something changed (dirty flag) and notifies listeners at
 * most once per animation frame (the Game's frame loop calls notifyIfDirty).
 * Referential stability is what lets selector hooks bail out of re-renders.
 */
export class GameStore {
  private readonly listeners = new Set<() => void>();
  private readonly read: () => GameState;
  private dirty = false;
  private snapshot: Readonly<GameState>;

  constructor(read: () => GameState) {
    this.read = read;
    this.snapshot = buildSnapshot(read());
  }

  markDirty(): void {
    this.dirty = true;
  }

  notifyIfDirty(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.snapshot = buildSnapshot(this.read());
    for (const listener of [...this.listeners]) listener();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): Readonly<GameState> => this.snapshot;
}

/** Fixed-shape shallow clone — cheap, and every nested object gets a fresh reference. */
function buildSnapshot(s: GameState): Readonly<GameState> {
  return {
    stardust: s.stardust,
    generators: { ...s.generators },
    upgrades: [...s.upgrades],
    achievements: { ...s.achievements },
    stats: { ...s.stats },
    victory: { ...s.victory },
    settings: { ...s.settings },
  };
}
