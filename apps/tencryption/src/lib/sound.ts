/**
 * Light synthesized machine sounds with Web Audio: no audio files. Quiet ticks when letters drop
 * through the machine or a wheel turns, and a short two-note chime on a solve. Off when muted.
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') return null;
  try {
    ctx ??= new window.AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq: number, start: number, length: number, volume: number, type: OscillatorType): void {
  const ac = audio();
  if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/** Wakes audio up during a tap, so later ticks can play (browsers start audio only after a gesture). */
export function primeSound(): void {
  audio();
}

export function tick(on: boolean): void {
  if (on) blip(1650 + Math.round(Math.random() * 200), 0, 0.03, 0.035, 'square');
}

export function clack(on: boolean): void {
  if (on) blip(420, 0, 0.05, 0.05, 'triangle');
}

export function chime(on: boolean): void {
  if (!on) return;
  blip(660, 0, 0.16, 0.06, 'sine');
  blip(990, 0.11, 0.24, 0.06, 'sine');
}
