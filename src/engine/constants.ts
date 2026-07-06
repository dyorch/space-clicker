/** Lifetime stardust needed to win. */
export const GOAL = 1_000_000;

/** Fixed logic timestep — the economy runs at 10 Hz regardless of display refresh rate. */
export const TICK_MS = 100;

/**
 * If a single frame delta exceeds this, the tab was hidden/throttled: the gap is
 * granted through the capped offline-earnings path instead of being ticked.
 */
export const MAX_FRAME_ACCUM_MS = 2_000;

/** Offline earnings accrue for at most 8 hours. */
export const OFFLINE_CAP_SEC = 8 * 3600;

/** Absences shorter than this are granted silently (no "welcome back" modal). */
export const OFFLINE_MODAL_MIN_SEC = 60;

/** Autosave interval, in seconds of active play. */
export const AUTOSAVE_SEC = 10;

/** Generator cost growth: cost(n) = ceil(base * COST_GROWTH^owned). */
export const COST_GROWTH = 1.15;

/** Rolling window used for clicks-per-second stats and the burst achievement. */
export const CLICK_WINDOW_SEC = 1;

export const SAVE_KEY = 'space-clicker:save';
export const BACKUP_KEY = 'space-clicker:save:backup';
export const EXPORT_PREFIX = 'SC1.';
