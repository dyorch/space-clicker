import type { Game } from '../engine/game';

/**
 * All sound is synthesized with the Web Audio API — no audio assets shipped.
 * Wired to engine events (not React) so audio stays out of the render cycle.
 * The AudioContext is created lazily on the first user gesture (autoplay
 * policies, iOS unlock); the mute setting is read from game state per play.
 */
export function wireAudio(game: Game): void {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return;

  let ctx: AudioContext | null = null;

  const ensureCtx = (): AudioContext | null => {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  };

  window.addEventListener('pointerdown', () => void ensureCtx(), { once: true });

  const canPlay = (): AudioContext | null => {
    if (game.store.getSnapshot().settings.muted) return null;
    return ensureCtx();
  };

  const note = (
    audio: AudioContext,
    freq: number,
    at: number,
    dur: number,
    type: OscillatorType = 'triangle',
    peak = 0.06,
  ): void => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  };

  game.events.on('click', () => {
    const audio = canPlay();
    if (!audio) return;
    // Slight random detune keeps rapid clicking from sounding robotic.
    const detune = 1 + (Math.random() - 0.5) * 0.12;
    note(audio, 520 * detune, audio.currentTime, 0.06, 'triangle', 0.045);
  });

  game.events.on('purchase', () => {
    const audio = canPlay();
    if (!audio) return;
    const t0 = audio.currentTime;
    note(audio, 392, t0, 0.09, 'square', 0.035);
    note(audio, 587, t0 + 0.08, 0.13, 'square', 0.035);
  });

  game.events.on('achievementUnlocked', () => {
    const audio = canPlay();
    if (!audio) return;
    const t0 = audio.currentTime;
    note(audio, 523, t0, 0.14, 'sine', 0.06);
    note(audio, 659, t0 + 0.1, 0.14, 'sine', 0.06);
    note(audio, 784, t0 + 0.2, 0.24, 'sine', 0.06);
  });

  game.events.on('victory', () => {
    const audio = canPlay();
    if (!audio) return;
    const t0 = audio.currentTime;
    [523, 659, 784, 1046].forEach((freq, i) => {
      note(audio, freq, t0 + i * 0.13, 0.4, 'triangle', 0.07);
      note(audio, freq * 2, t0 + i * 0.13, 0.25, 'sine', 0.02);
    });
  });
}
