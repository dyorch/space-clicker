import type { OfflineGrant } from '../../engine/types';
import { formatDuration, formatInt } from '../format';
import { useLocale, useT } from '../hooks/useGame';
import { Modal } from './Modal';

/** Informational only — the offline earnings are already applied by the engine. */
export function WelcomeBackModal({
  grant,
  onClose,
}: {
  grant: OfflineGrant | null;
  onClose: () => void;
}) {
  const t = useT();
  const locale = useLocale();

  return (
    <Modal open={grant !== null} onClose={onClose}>
      {grant && (
        <div className="text-center">
          <div className="text-5xl" aria-hidden="true">
            🛸
          </div>
          <h2 className="mt-2 text-xl font-bold text-nebula-300">{t('welcome.title')}</h2>
          <p className="mt-2 text-sm text-slate-300">
            {t('welcome.body', {
              time: formatDuration(grant.effectiveSec),
              amount: formatInt(grant.earned, locale),
            })}
          </p>
          {grant.capped && <p className="mt-1 text-xs text-slate-500">{t('welcome.capped')}</p>}
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="mt-5 min-h-11 w-full rounded-xl bg-nebula-600 font-bold text-white transition-colors hover:bg-nebula-500"
          >
            {t('welcome.continue')}
          </button>
        </div>
      )}
    </Modal>
  );
}
