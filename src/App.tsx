import { useEffect, useMemo, useState } from 'react';
import type { OfflineGrant } from './engine/types';
import { createFxBus } from './ui/fx';
import { useGameEvent } from './ui/hooks/useGameEvent';
import { useLocale } from './ui/hooks/useGame';
import { FxCanvas } from './ui/components/FxCanvas';
import { Hud } from './ui/components/Hud';
import { Planet } from './ui/components/Planet';
import { SettingsMenu } from './ui/components/SettingsMenu';
import { Shop } from './ui/components/Shop';
import { Starfield } from './ui/components/Starfield';
import { ToastHost } from './ui/components/ToastHost';
import { VictoryModal } from './ui/components/VictoryModal';
import { WelcomeBackModal } from './ui/components/WelcomeBackModal';

export function App({ initialGrant }: { initialGrant: OfflineGrant | null }) {
  const locale = useLocale();
  const fxBus = useMemo(() => createFxBus(), []);

  // Offline grant from boot, or from a long tab-hidden gap mid-session.
  const [grant, setGrant] = useState<OfflineGrant | null>(initialGrant);
  useGameEvent('offlineEarnings', (e) => setGrant(e.grant));

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-space-950 text-slate-200 lg:flex-row">
      <main className="relative flex min-h-0 flex-1 flex-col items-center overflow-hidden">
        <Starfield />
        <FxCanvas bus={fxBus} />
        <Hud />
        <div className="relative z-10 grid min-h-0 flex-1 place-items-center py-4">
          <Planet bus={fxBus} />
        </div>
        <SettingsMenu />
      </main>

      <aside className="h-[44dvh] shrink-0 border-t border-space-700 bg-space-900/85 backdrop-blur lg:h-auto lg:w-[420px] lg:border-t-0 lg:border-l">
        <Shop />
      </aside>

      <ToastHost />
      <VictoryModal />
      <WelcomeBackModal grant={grant} onClose={() => setGrant(null)} />
    </div>
  );
}
