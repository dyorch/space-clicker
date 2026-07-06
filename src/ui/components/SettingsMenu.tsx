import { useState } from 'react';
import { LOCALES, LOCALE_NAMES } from '../../i18n';
import { useGame, useGameSelector, useT } from '../hooks/useGame';
import { Modal } from './Modal';

type Status = 'copied' | 'importOk' | 'importInvalid' | 'importCorrupt' | null;

export function SettingsMenu() {
  const game = useGame();
  const t = useT();
  const locale = useGameSelector((s) => s.settings.locale);
  const muted = useGameSelector((s) => s.settings.muted);

  const [open, setOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [status, setStatus] = useState<Status>(null);
  const [resetArmed, setResetArmed] = useState(false);

  const close = () => {
    setOpen(false);
    setStatus(null);
    setResetArmed(false);
    setImportText('');
  };

  const copySave = async () => {
    try {
      await navigator.clipboard.writeText(game.exportSave());
      setStatus('copied');
    } catch {
      // Clipboard can be blocked; the import box below still allows manual copy.
      window.prompt(t('settings.export'), game.exportSave());
    }
  };

  const applyImport = () => {
    if (!importText.trim()) return;
    const result = game.importSave(importText);
    if (result.ok) {
      setStatus('importOk');
      setImportText('');
    } else {
      setStatus(result.reason === 'invalid' ? 'importInvalid' : 'importCorrupt');
    }
  };

  const statusText: Record<NonNullable<Status>, string> = {
    copied: t('toast.copied'),
    importOk: t('toast.importOk'),
    importInvalid: t('toast.importInvalid'),
    importCorrupt: t('toast.importCorrupt'),
  };

  return (
    <>
      <button
        type="button"
        aria-label={t('settings.aria')}
        onClick={() => setOpen(true)}
        className="absolute top-3 right-3 z-30 grid h-11 w-11 place-items-center rounded-full border border-space-600 bg-space-800/80 text-xl backdrop-blur transition-colors hover:bg-space-700"
      >
        ⚙️
      </button>

      <Modal open={open} onClose={close}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-100">{t('settings.title')}</h2>
          <button
            type="button"
            onClick={close}
            aria-label={t('settings.close')}
            className="grid h-9 w-9 place-items-center rounded-full text-slate-400 transition-colors hover:bg-space-700 hover:text-slate-100"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-5">
          <section>
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              {t('settings.language')}
            </h3>
            <div className="mt-2 flex gap-1.5">
              {LOCALES.map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={locale === code}
                  onClick={() => game.setLocale(code)}
                  className={`min-h-10 flex-1 rounded-lg text-sm font-semibold transition-colors ${
                    locale === code
                      ? 'bg-nebula-600 text-white'
                      : 'bg-space-900 text-slate-300 hover:bg-space-700'
                  }`}
                >
                  {LOCALE_NAMES[code]}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              {t('settings.sound')}
            </h3>
            <button
              type="button"
              aria-pressed={!muted}
              onClick={() => game.toggleMute()}
              className="mt-2 min-h-10 w-full rounded-lg bg-space-900 text-sm font-semibold text-slate-200 transition-colors hover:bg-space-700"
            >
              {muted ? `🔇 ${t('settings.off')}` : `🔊 ${t('settings.on')}`}
            </button>
          </section>

          <section>
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              {t('settings.data')}
            </h3>
            <div className="mt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void copySave()}
                className="min-h-10 rounded-lg bg-space-900 text-sm font-semibold text-slate-200 transition-colors hover:bg-space-700"
              >
                📋 {t('settings.export')}
              </button>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={t('settings.importPlaceholder')}
                  aria-label={t('settings.import')}
                  className="min-h-10 min-w-0 flex-1 rounded-lg border border-space-600 bg-space-950 px-3 text-xs text-slate-200 placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={applyImport}
                  className="min-h-10 shrink-0 rounded-lg bg-space-900 px-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-space-700"
                >
                  {t('settings.importApply')}
                </button>
              </div>
              {status && (
                <p aria-live="polite" className="text-xs text-nebula-300">
                  {statusText[status]}
                </p>
              )}
            </div>
          </section>

          <section>
            <button
              type="button"
              onClick={() => {
                if (!resetArmed) {
                  setResetArmed(true);
                  return;
                }
                game.reset();
                close();
              }}
              className={`min-h-10 w-full rounded-lg text-sm font-semibold transition-colors ${
                resetArmed
                  ? 'bg-red-600 text-white hover:bg-red-500'
                  : 'bg-space-900 text-red-400 hover:bg-space-700'
              }`}
            >
              {resetArmed ? `⚠️ ${t('settings.resetConfirm')}` : `🗑️ ${t('settings.reset')}`}
            </button>
          </section>

          <p className="text-center text-xs text-slate-600">
            <a
              href="https://dyorch.com"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-nebula-300"
            >
              dyorch.com
            </a>
          </p>
        </div>
      </Modal>
    </>
  );
}
