/**
 * Tencryption's title music: a moody D minor chiptune loop made with Web Audio only (no audio files).
 * A soft pulse lead, a warm triangle bass and a quiet plucked arpeggio run through a gentle low-pass
 * filter. It starts on the first tap or key press (browsers block audio before that), plays softer
 * during puzzles, and pauses while the app is hidden.
 *
 * The score and the level rules are pure, so node --test can check them.
 */

export const BPM = 72;
/** Sixteenth notes per bar (4/4). */
export const STEPS_PER_BAR = 16;
export const BARS = 16;
export const LOOP_STEPS = STEPS_PER_BAR * BARS;
export const STEP_SECONDS = 60 / BPM / 4;

/** Music level on the start screen and menus, and while solving a puzzle (about 40%). */
export const MENU_LEVEL = 0.5;
export const GAMEPLAY_LEVEL = 0.2;

export type Voice = 'lead' | 'bass' | 'arp';

export interface Note {
  voice: Voice;
  /** MIDI note number. */
  midi: number;
  /** Step in the loop where the note starts. */
  step: number;
  /** Length in steps. */
  length: number;
  gain: number;
}

// One chord per bar: Dm, Dm, Bb, Bb, Gm, Gm, A, A, Dm, Dm, Bb, C, Gm, A, Dm, A.
const CHORDS: readonly (readonly number[])[] = [
  [62, 65, 69], [62, 65, 69], [58, 62, 65], [58, 62, 65],
  [55, 58, 62], [55, 58, 62], [57, 61, 64], [57, 61, 64],
  [62, 65, 69], [62, 65, 69], [58, 62, 65], [60, 64, 67],
  [55, 58, 62], [57, 61, 64], [62, 65, 69], [57, 61, 64],
];
const ROOTS: readonly number[] = [38, 38, 34, 34, 31, 31, 33, 33, 38, 38, 34, 36, 31, 33, 38, 33];

// Lead: [midi, length in steps], 0 for a rest. Each bar adds up to 16 steps.
const LEAD: readonly (readonly (readonly [number, number])[])[] = [
  [[74, 6], [77, 2], [76, 8]],
  [[74, 4], [72, 4], [69, 8]],
  [[70, 6], [74, 2], [77, 8]],
  [[76, 4], [74, 4], [72, 4], [70, 4]],
  [[70, 8], [67, 4], [70, 4]],
  [[74, 6], [72, 2], [70, 8]],
  [[69, 4], [73, 4], [76, 8]],
  [[73, 4], [76, 4], [81, 4], [76, 4]],
  [[77, 6], [76, 2], [74, 8]],
  [[72, 4], [74, 4], [77, 8]],
  [[77, 8], [74, 4], [70, 4]],
  [[72, 6], [76, 2], [79, 8]],
  [[79, 4], [77, 4], [74, 8]],
  [[73, 4], [76, 4], [69, 8]],
  [[74, 12], [0, 4]],
  [[73, 8], [69, 4], [0, 4]],
];

/** Every note of the loop, in start order. */
export function buildScore(): Note[] {
  const notes: Note[] = [];
  for (let bar = 0; bar < BARS; bar++) {
    const start = bar * STEPS_PER_BAR;
    let at = 0;
    for (const [midi, length] of LEAD[bar]) {
      if (midi > 0) notes.push({ voice: 'lead', midi, step: start + at, length, gain: 0.16 });
      at += length;
    }
    // Bass: root on beat 1, the fifth or root on beat 3, held.
    notes.push({ voice: 'bass', midi: ROOTS[bar], step: start, length: 8, gain: 0.3 });
    notes.push({ voice: 'bass', midi: ROOTS[bar] + (bar % 2 === 0 ? 7 : 0), step: start + 8, length: 8, gain: 0.26 });
    // Arpeggio: soft eighth notes climbing and falling through the chord.
    const chord = CHORDS[bar];
    const order = [0, 1, 2, 1, 0, 1, 2, 1];
    order.forEach((i, k) => {
      notes.push({ voice: 'arp', midi: chord[i] + (i === 0 && k >= 4 ? 12 : 0), step: start + k * 2, length: 1, gain: 0.07 });
    });
  }
  return notes.sort((a, b) => a.step - b.step);
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Where the music should be: off, waiting for the first tap, playing, or paused while hidden. */
export type MusicState = 'off' | 'waiting' | 'playing' | 'hidden';

export function musicState(input: { enabled: boolean; unlocked: boolean; hidden: boolean }): MusicState {
  if (!input.enabled) return 'off';
  if (!input.unlocked) return 'waiting';
  return input.hidden ? 'hidden' : 'playing';
}

export function targetLevel(gameplay: boolean): number {
  return gameplay ? GAMEPLAY_LEVEL : MENU_LEVEL;
}

class MusicPlayer {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private nextStep = 0;
  private nextTime = 0;
  private enabled = true;
  private unlocked = false;
  private hidden = false;
  private gameplay = false;
  private listening = false;

  /** Follows the Music setting. Turning it on from a tap starts the music right away. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled && !this.unlocked && this.isGestureActive()) this.unlocked = true;
    this.apply();
  }

  setGameplay(gameplay: boolean): void {
    if (gameplay === this.gameplay) return;
    this.gameplay = gameplay;
    this.fadeTo(targetLevel(gameplay), 0.8);
  }

  getState(): MusicState {
    return musicState({ enabled: this.enabled, unlocked: this.unlocked, hidden: this.hidden });
  }

  /** Listens for the first tap or key press, and for the app being hidden or shown. Call once. */
  listen(): void {
    if (this.listening || typeof window === 'undefined') return;
    this.listening = true;
    const unlock = () => {
      if (this.unlocked) return;
      this.unlocked = true;
      this.apply();
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true });
    const update = () => {
      this.hidden = document.visibilityState === 'hidden';
      this.apply();
    };
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pagehide', () => {
      this.hidden = true;
      this.apply();
    });
    window.addEventListener('pageshow', update);
    update();
  }

  private isGestureActive(): boolean {
    try {
      const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
      return activation ? activation.isActive : false;
    } catch {
      return false;
    }
  }

  private context(): AudioContext | null {
    if (this.ac) return this.ac;
    if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') return null;
    try {
      const ac = new window.AudioContext();
      const master = ac.createGain();
      master.gain.value = targetLevel(this.gameplay);
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.6;
      // A touch of space, kept quiet.
      const delay = ac.createDelay(1);
      delay.delayTime.value = STEP_SECONDS * 3;
      const feedback = ac.createGain();
      feedback.gain.value = 0.22;
      const wet = ac.createGain();
      wet.gain.value = 0.18;
      const limiter = ac.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 6;
      master.connect(filter);
      filter.connect(limiter);
      filter.connect(delay);
      delay.connect(feedback).connect(delay);
      delay.connect(wet).connect(limiter);
      limiter.connect(ac.destination);
      this.ac = ac;
      this.master = master;
      return ac;
    } catch {
      return null;
    }
  }

  private apply(): void {
    const state = this.getState();
    if (state === 'playing') this.start();
    else this.stop(state === 'off');
  }

  private start(): void {
    const ac = this.context();
    if (!ac || this.timer !== null) return;
    const begin = () => {
      if (this.getState() !== 'playing' || this.timer !== null) return;
      this.nextTime = ac.currentTime + 0.08;
      this.timer = window.setInterval(() => this.schedule(), 60);
      this.schedule();
      this.fadeTo(targetLevel(this.gameplay), 1.2, true);
    };
    if (ac.state === 'suspended') void ac.resume().then(begin).catch(() => undefined);
    else begin();
  }

  private stop(reset: boolean): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (reset) this.nextStep = 0;
    const ac = this.ac;
    if (!ac) return;
    this.fadeTo(0, 0.15);
    // Let the fade finish before suspending, so stopping doesn't click.
    window.setTimeout(() => {
      if (this.timer === null && ac.state === 'running') void ac.suspend().catch(() => undefined);
    }, 250);
  }

  private fadeTo(level: number, seconds: number, fromZero = false): void {
    const ac = this.ac;
    const master = this.master;
    if (!ac || !master) return;
    const now = ac.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(fromZero ? 0.0001 : master.gain.value, now);
    master.gain.linearRampToValueAtTime(level, now + seconds);
  }

  private schedule(): void {
    const ac = this.ac;
    if (!ac) return;
    const score = SCORE;
    while (this.nextTime < ac.currentTime + 0.25) {
      for (const note of score) {
        if (note.step === this.nextStep) this.play(ac, note, this.nextTime);
      }
      this.nextTime += STEP_SECONDS;
      this.nextStep = (this.nextStep + 1) % LOOP_STEPS;
    }
  }

  private pulse: PeriodicWave | null = null;

  private play(ac: AudioContext, note: Note, time: number): void {
    const master = this.master;
    if (!master) return;
    const osc = ac.createOscillator();
    if (note.voice === 'lead') {
      // A narrow pulse: softer and hollower than a plain square wave.
      this.pulse ??= pulseWave(ac);
      osc.setPeriodicWave(this.pulse);
    } else {
      osc.type = 'triangle';
    }
    osc.frequency.setValueAtTime(midiToFreq(note.midi), time);
    const env = ac.createGain();
    const length = note.length * STEP_SECONDS;
    const attack = note.voice === 'arp' ? 0.004 : 0.03;
    const release = note.voice === 'arp' ? 0.18 : note.voice === 'bass' ? 0.12 : 0.1;
    const sustain = note.voice === 'arp' ? 0.25 : 0.75;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(note.gain, time + attack);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, note.gain * sustain), time + Math.max(attack + 0.01, length * 0.9));
    env.gain.exponentialRampToValueAtTime(0.0001, time + length + release);
    osc.connect(env).connect(master);
    osc.start(time);
    osc.stop(time + length + release + 0.05);
  }
}

function pulseWave(ac: AudioContext): PeriodicWave {
  const n = 32;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  const duty = 0.25;
  for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return ac.createPeriodicWave(real, imag);
}

const SCORE = buildScore();

export const music = new MusicPlayer();
