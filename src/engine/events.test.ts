import { describe, expect, it, vi } from 'vitest';
import { Emitter } from './events';

type TestEvent = { type: 'ping'; value: number } | { type: 'pong'; label: string };

describe('Emitter', () => {
  it('delivers events only to listeners of that type, with the narrowed payload', () => {
    const emitter = new Emitter<TestEvent>();
    const onPing = vi.fn();
    const onPong = vi.fn();
    emitter.on('ping', onPing);
    emitter.on('pong', onPong);

    emitter.emit({ type: 'ping', value: 42 });

    expect(onPing).toHaveBeenCalledExactlyOnceWith({ type: 'ping', value: 42 });
    expect(onPong).not.toHaveBeenCalled();
  });

  it('stops delivering after unsubscribe', () => {
    const emitter = new Emitter<TestEvent>();
    const listener = vi.fn();
    const off = emitter.on('ping', listener);

    emitter.emit({ type: 'ping', value: 1 });
    off();
    emitter.emit({ type: 'ping', value: 2 });

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('supports multiple listeners and unsubscribing during emit', () => {
    const emitter = new Emitter<TestEvent>();
    const calls: string[] = [];
    const offA = emitter.on('ping', () => {
      calls.push('a');
      offA();
    });
    emitter.on('ping', () => calls.push('b'));

    emitter.emit({ type: 'ping', value: 1 });
    emitter.emit({ type: 'ping', value: 2 });

    expect(calls).toEqual(['a', 'b', 'b']);
  });
});
