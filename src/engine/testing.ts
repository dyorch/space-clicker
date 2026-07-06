import type { StorageLike } from './types';

export interface MemStorage extends StorageLike {
  data: Map<string, string>;
}

/** In-memory StorageLike for deterministic persistence tests. */
export function memStorage(): MemStorage {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}
