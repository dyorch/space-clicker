import type { Locale } from '../engine/types';
import { en, type TranslationKey } from './en';
import { es } from './es';
import { fr } from './fr';

export type { TranslationKey };

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = { en, es, fr };

export const LOCALES: readonly Locale[] = ['en', 'es', 'fr'];

/** Native names, shown in the language picker (deliberately not translated). */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
};

/** Translate a key, replacing every `{token}` with the given params. */
export function t(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  let text = DICTIONARIES[locale][key];
  if (params) {
    for (const [token, value] of Object.entries(params)) {
      text = text.replaceAll(`{${token}}`, String(value));
    }
  }
  return text;
}

/** Best match from the browser's language preferences; falls back to English. */
export function detectLocale(): Locale {
  if (typeof navigator === 'undefined') return 'en';
  const candidates = navigator.languages ?? [navigator.language];
  for (const candidate of candidates) {
    const base = candidate?.toLowerCase().slice(0, 2);
    if (base === 'en' || base === 'es' || base === 'fr') return base;
  }
  return 'en';
}
