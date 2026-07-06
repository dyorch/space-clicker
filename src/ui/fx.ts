import { Emitter } from '../engine/events';

/**
 * Tiny bus carrying click coordinates from the Planet button to the FX canvas.
 * Kept outside React state on purpose: particle spawning must never re-render.
 */
export type FxEvent = { type: 'burst'; x: number; y: number; value: number };

export type FxBus = Emitter<FxEvent>;

export function createFxBus(): FxBus {
  return new Emitter<FxEvent>();
}
