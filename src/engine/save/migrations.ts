import { SAVE_VERSION } from './schema';

export interface Migration {
  /** Version this migration upgrades FROM. It must set `version` to from + 1. */
  from: number;
  migrate(raw: Record<string, unknown>): Record<string, unknown>;
}

/**
 * Ordered migration chain. When the save format changes: bump SAVE_VERSION,
 * add a `{ from: <old>, migrate }` entry here, and the load pipeline upgrades
 * old saves step by step before the final schema validation.
 */
export const MIGRATIONS: readonly Migration[] = [];

export function runMigrations(
  raw: unknown,
  migrations: readonly Migration[] = MIGRATIONS,
): unknown {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return raw;
  let current = raw as Record<string, unknown>;
  // Guard against a buggy migration that forgets to bump `version`.
  for (let steps = 0; steps < 32; steps++) {
    const version = current['version'];
    if (typeof version !== 'number' || !Number.isInteger(version)) return current;
    if (version >= SAVE_VERSION) return current;
    const migration = migrations.find((m) => m.from === version);
    if (!migration) return current;
    current = migration.migrate(current);
  }
  return current;
}
