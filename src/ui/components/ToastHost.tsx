import { useEffect, useRef, useState } from 'react';
import { ACHIEVEMENT_MAP } from '../../engine/content/achievements';
import { useGameEvent } from '../hooks/useGameEvent';
import { useT } from '../hooks/useGame';
import type { TranslationKey } from '../../i18n';

interface Toast {
  id: number;
  icon: string;
  title: string;
  body?: string;
}

const TOAST_MS = 4_500;

export function ToastHost() {
  const t = useT();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      for (const timer of timers.current) clearTimeout(timer);
    },
    [],
  );

  const push = (toast: Omit<Toast, 'id'>) => {
    const id = ++nextId.current;
    setToasts((prev) => [...prev.slice(-2), { id, ...toast }]);
    timers.current.push(
      window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), TOAST_MS),
    );
  };

  useGameEvent('achievementUnlocked', (e) => {
    push({
      icon: ACHIEVEMENT_MAP[e.id].icon,
      title: t('toast.achievementTitle'),
      body: t(`ach.${e.id}.name` as TranslationKey),
    });
  });

  useGameEvent('saveError', (e) => {
    push({
      icon: '⚠️',
      title: t(e.reason === 'corrupt' ? 'toast.saveCorrupt' : 'toast.saveQuota'),
    });
  });

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-72 flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex animate-toast-in items-center gap-3 rounded-xl border border-star-400/40 bg-space-800/95 px-3 py-2.5 shadow-xl backdrop-blur"
        >
          <span className="text-2xl" aria-hidden="true">
            {toast.icon}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-star-300">{toast.title}</div>
            {toast.body && <div className="truncate text-xs text-slate-300">{toast.body}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
