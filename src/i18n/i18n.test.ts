import { afterEach, describe, expect, it, vi } from 'vitest';
import { en, type TranslationKey } from './en';
import { es } from './es';
import { fr } from './fr';
import { detectLocale, t } from './index';

function tokensOf(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '').sort();
}

describe('dictionaries', () => {
  // Key completeness is enforced at compile time (es/fr are typed against
  // keyof typeof en) — here we only check what types cannot: placeholders.
  it('use the same {placeholders} in every locale', () => {
    for (const key of Object.keys(en) as TranslationKey[]) {
      const reference = tokensOf(en[key]);
      expect(tokensOf(es[key]), `es:${key}`).toEqual(reference);
      expect(tokensOf(fr[key]), `fr:${key}`).toEqual(reference);
    }
  });

  it('have no empty strings', () => {
    for (const dict of [en, es, fr]) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim(), key).not.toBe('');
      }
    }
  });
});

describe('t', () => {
  it('translates per locale', () => {
    expect(t('en', 'tabs.achievements')).toBe('Achievements');
    expect(t('es', 'tabs.achievements')).toBe('Logros');
    expect(t('fr', 'tabs.achievements')).toBe('Succès');
  });

  it('interpolates every occurrence of a token', () => {
    expect(t('en', 'welcome.body', { time: '2h', amount: '1,000' })).toBe(
      'While you were away for 2h, your fleet produced 1,000 stardust.',
    );
  });
});

describe('detectLocale', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('picks the first supported browser language', () => {
    vi.stubGlobal('navigator', { languages: ['de-DE', 'fr-CA', 'en-US'] });
    expect(detectLocale()).toBe('fr');
  });

  it('falls back to English for unsupported languages', () => {
    vi.stubGlobal('navigator', { languages: ['de-DE', 'ja-JP'] });
    expect(detectLocale()).toBe('en');
  });
});
