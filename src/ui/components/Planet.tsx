import { useRef } from 'react';
import { useGame, useT } from '../hooks/useGame';
import type { FxBus } from '../fx';

/**
 * The clickable planet. A real <button>, so keyboard focus and Space/Enter
 * come for free — key auto-repeat is explicitly ignored so holding Enter
 * cannot machine-gun clicks.
 */
export function Planet({ bus }: { bus: FxBus }) {
  const game = useGame();
  const t = useT();
  const buttonRef = useRef<HTMLButtonElement>(null);

  const mine = (clientX?: number, clientY?: number) => {
    const value = game.click();
    const rect = buttonRef.current?.getBoundingClientRect();
    bus.emit({
      type: 'burst',
      x: clientX ?? (rect ? rect.left + rect.width / 2 : 0),
      y: clientY ?? (rect ? rect.top + rect.height * 0.3 : 0),
      value,
    });
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={t('planet.aria')}
      className="planet-btn group relative z-10 h-52 w-52 cursor-pointer rounded-full outline-offset-8 focus-visible:outline-2 focus-visible:outline-nebula-400 sm:h-64 sm:w-64 lg:h-80 lg:w-80"
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        mine(e.clientX, e.clientY);
      }}
      onKeyDown={(e) => {
        if (e.repeat) return;
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          mine();
        }
      }}
    >
      <span className="block h-full w-full motion-safe:animate-float">
        <PlanetArt />
      </span>
    </button>
  );
}

function PlanetArt() {
  return (
    <svg
      viewBox="0 0 220 220"
      className="h-full w-full drop-shadow-[0_0_50px_rgba(99,102,241,0.4)] transition group-hover:drop-shadow-[0_0_65px_rgba(99,102,241,0.55)]"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="planet-body" cx="38%" cy="32%" r="80%">
          <stop offset="0%" stopColor="#c7d2fe" />
          <stop offset="35%" stopColor="#818cf8" />
          <stop offset="70%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#1e1b4b" />
        </radialGradient>
        <clipPath id="ring-front">
          <rect x="0" y="118" width="220" height="102" transform="rotate(-16 110 118)" />
        </clipPath>
      </defs>

      {/* Ring, back half (behind the planet) */}
      <ellipse
        cx="110" cy="118" rx="102" ry="28"
        fill="none" stroke="#fbbf24" strokeOpacity="0.35" strokeWidth="7"
        transform="rotate(-16 110 118)"
      />

      <circle cx="110" cy="110" r="72" fill="url(#planet-body)" />

      {/* Craters */}
      <circle cx="86" cy="92" r="13" fill="#312e81" opacity="0.6" />
      <circle cx="132" cy="130" r="9" fill="#312e81" opacity="0.55" />
      <circle cx="122" cy="78" r="6" fill="#312e81" opacity="0.5" />
      <circle cx="95" cy="140" r="7" fill="#312e81" opacity="0.5" />
      <circle cx="145" cy="100" r="5" fill="#312e81" opacity="0.45" />

      {/* Sheen */}
      <ellipse cx="88" cy="76" rx="34" ry="20" fill="#ffffff" opacity="0.14" transform="rotate(-28 88 76)" />

      {/* Ring, front half (in front of the planet) */}
      <ellipse
        cx="110" cy="118" rx="102" ry="28"
        fill="none" stroke="#fbbf24" strokeOpacity="0.8" strokeWidth="7"
        transform="rotate(-16 110 118)"
        clipPath="url(#ring-front)"
      />
    </svg>
  );
}
