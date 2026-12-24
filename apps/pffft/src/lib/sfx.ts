/**
 * Pffft!'s sound effects: short synthesized balloon sounds with Web Audio only (no audio files).
 * A soft puff from the pump, a rubbery squeak for twists, joins and untwists, a pop, and a little
 * fanfare for a star in Challenge. They follow the Sound effects setting and share nothing with the music.
 */

export type SfxName = 'pump' | 'squeak' | 'pop' | 'win';

class SfxPlayer {
  private ac: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private enabled = true;
  private lastPump = 0;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private context(): AudioContext | null {
    if (this.ac) return this.ac;
    if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') return null;
    try {
      const ac = new window.AudioContext();
      const out = ac.createGain();
      out.gain.value = 0.6;
      const limiter = ac.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 8;
      out.connect(limiter).connect(ac.destination);
      this.ac = ac;
      this.out = out;
      return ac;
    } catch {
      return null;
    }
  }

  private noiseBuffer(ac: AudioContext): AudioBuffer {
    if (!this.noise) {
      const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.4), ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buffer;
    }
    return this.noise;
  }

  play(name: SfxName): void {
    if (!this.enabled) return;
    const ac = this.context();
    const out = this.out;
    if (!ac || !out) return;
    if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
    const t = ac.currentTime + 0.005;
    if (name === 'pump') {
      // Strokes come quickly; keep puffs from piling up.
      if (t - this.lastPump < 0.09) return;
      this.lastPump = t;
      this.puff(ac, out, t);
    } else if (name === 'squeak') this.squeak(ac, out, t);
    else if (name === 'pop') this.pop(ac, out, t);
    else this.win(ac, out, t);
  }

  private puff(ac: AudioContext, out: GainNode, t: number): void {
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer(ac);
    const band = ac.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(900, t);
    band.frequency.exponentialRampToValueAtTime(500, t + 0.12);
    band.Q.value = 0.8;
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    src.connect(band).connect(env).connect(out);
    src.start(t);
    src.stop(t + 0.15);
  }

  private squeak(ac: AudioContext, out: GainNode, t: number): void {
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100, t);
    osc.frequency.exponentialRampToValueAtTime(1900, t + 0.07);
    osc.frequency.exponentialRampToValueAtTime(1500, t + 0.16);
    // Rubbery wobble.
    const lfo = ac.createOscillator();
    lfo.frequency.value = 28;
    const depth = ac.createGain();
    depth.gain.value = 60;
    lfo.connect(depth).connect(osc.frequency);
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(env).connect(out);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.2);
    lfo.stop(t + 0.2);
  }

  private pop(ac: AudioContext, out: GainNode, t: number): void {
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer(ac);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, t);
    lp.frequency.exponentialRampToValueAtTime(400, t + 0.12);
    const env = ac.createGain();
    env.gain.setValueAtTime(0.5, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    src.connect(lp).connect(env).connect(out);
    src.start(t);
    src.stop(t + 0.16);
    const thump = ac.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(220, t);
    thump.frequency.exponentialRampToValueAtTime(70, t + 0.1);
    const te = ac.createGain();
    te.gain.setValueAtTime(0.35, t);
    te.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    thump.connect(te).connect(out);
    thump.start(t);
    thump.stop(t + 0.14);
  }

  private win(ac: AudioContext, out: GainNode, t: number): void {
    [77, 81, 84, 89].forEach((midi, i) => {
      const at = t + i * 0.09;
      const osc = ac.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
      const env = ac.createGain();
      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime(0.18, at + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, at + (i === 3 ? 0.45 : 0.16));
      osc.connect(env).connect(out);
      osc.start(at);
      osc.stop(at + 0.5);
    });
  }
}

export const sfx = new SfxPlayer();
