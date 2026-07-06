import { useEffect, useRef } from 'react';
import type { GameEvent } from '../../engine/types';
import { useGame } from './useGame';

/**
 * Subscribe to a typed engine event for the lifetime of the component.
 * The handler is kept in a ref so callers can pass inline closures without
 * resubscribing every render.
 */
export function useGameEvent<T extends GameEvent['type']>(
  type: T,
  handler: (event: Extract<GameEvent, { type: T }>) => void,
): void {
  const game = useGame();
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => game.events.on(type, (e) => handlerRef.current(e)), [game, type]);
}
