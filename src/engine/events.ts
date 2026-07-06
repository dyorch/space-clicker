type EventOf<E, T> = Extract<E, { type: T }>;

/**
 * Minimal typed event emitter. Listeners subscribe to one event type and
 * receive the narrowed payload; `on` returns the unsubscribe function.
 */
export class Emitter<E extends { type: string }> {
  private readonly listeners = new Map<E['type'], Set<(e: E) => void>>();

  on<T extends E['type']>(type: T, fn: (e: EventOf<E, T>) => void): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    const listener = fn as (e: E) => void;
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  }

  emit(e: E): void {
    const set = this.listeners.get(e.type);
    if (!set) return;
    // Copy so listeners can unsubscribe (themselves or others) mid-emit.
    for (const fn of [...set]) fn(e);
  }
}
