import type { Locale } from '../engine/types';

/**
 * Number formatting, memoized per locale (Intl.NumberFormat construction is
 * expensive; these run inside 10 Hz HUD renders).
 */

const intFormats = new Map<Locale, Intl.NumberFormat>();
const compactFormats = new Map<Locale, Intl.NumberFormat>();
const rateFormats = new Map<Locale, Intl.NumberFormat>();

function cached(
  cache: Map<Locale, Intl.NumberFormat>,
  locale: Locale,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  let format = cache.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    cache.set(locale, format);
  }
  return format;
}

/**
 * Whole amounts: fully grouped below one million (watching the digits climb is
 * half the fun of a clicker), compact notation from there on (1.2M, 45.6M…).
 */
export function formatInt(value: number, locale: Locale): string {
  const n = Math.floor(value);
  if (Math.abs(n) < 1_000_000) {
    return cached(intFormats, locale, { maximumFractionDigits: 0 }).format(n);
  }
  return cached(compactFormats, locale, {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(n);
}

/** Rates: one decimal below 100/s (0.5/s matters early), whole numbers above. */
export function formatRate(value: number, locale: Locale): string {
  if (value < 100) {
    return cached(rateFormats, locale, { maximumFractionDigits: 1 }).format(value);
  }
  return formatInt(value, locale);
}

/** Compact duration: "1h 04m", "23m 12s", "45s". Locale-neutral units. */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}
