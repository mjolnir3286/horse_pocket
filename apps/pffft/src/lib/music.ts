/**
 * Pffft!'s title music: a bright, bouncy amusement-park chiptune loop made with Web Audio only (no
 * audio files). A calliope-style pulse lead, an oom-pah triangle bass with off-beat chord pahs, and a
 * light sparkle arpeggio run through a gentle low-pass filter and a limiter. It starts on the first
 * tap or key press (browsers block audio before that), plays softer during play, and pauses while
 * the app is hidden.
 *
 * The score and the level rules are pure, so node --test can check them.
 */

export const BPM = 128;
/** Sixteenth notes per bar (4/4). */
export const STEPS_PER_BAR = 16;
export const BARS = 16;
export const LOOP_STEPS = STEPS_PER_BAR * BARS;
export const STEP_SECONDS = 60 / BPM / 4;

/** Music level on the start screen, and while playing (about 38%). */
export const MENU_LEVEL = 0.5;
export const GAMEPLAY_LEVEL = 0.19;

export type Voice = 'lead' | 'bass' | 'pah' | 'arp';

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

// Chords in F major, one per bar:
// F, F, C7, C7, F, Dm, Bb, C7, F, F, Bb, C7, Dm, Bb, C7, F.
const F = [65, 69, 72];
const C7 = [64, 67, 70];
const DM = [62, 65, 69];
const BB = [62, 65, 70];
const CHORDS: readonly (readonly number[])[] = [F, F, C7, C7, F, DM, BB, C7, F, F, BB, C7, DM, BB, C7, F];
// Bass roots: F2, C2, D2, Bb1.
const ROOTS: readonly number[] = [41, 41, 36, 36, 41, 38, 34, 36, 41, 41, 34, 36, 38, 34, 36, 41];

// Lead: [midi, length in steps], 0 for a rest. Each bar adds up to 16 steps.
const LEAD: readonly (readonly (readonly [number, number])[])[] = [
  // A: bouncy calliope tune
  [[77, 2], [81, 2], [84, 2], [81, 2], [77, 2], [81, 2], [84, 4]],
  [[86, 2], [84, 2], [81, 2], [79, 2], [77, 4], [0, 2], [79, 2]],
  [[79, 2], [82, 2], [84, 2], [82, 2], [79, 2], [76, 2], [79, 4]],
  [[82, 2], [79, 2], [76, 2], [74, 2], [72, 4], [76, 2], [79, 2]],
  [[77, 2], [81, 2], [84, 2], [81, 2], [86, 2], [84, 2], [81, 4]],
  [[81, 2], [77, 2], [74, 2], [77, 2], [81, 4], [79, 2], [77, 2]],
  [[74, 2], [77, 2], [82, 4], [81, 2], [79, 2], [77, 4]],
  [[76, 2], [79, 2], [82, 2], [84, 2], [82, 4], [79, 2], [0, 2]],
  // B: higher, skipping answer
  [[84, 3], [81, 1], [84, 2], [86, 2], [84, 2], [81, 2], [77, 4]],
  [[79, 2], [81, 2], [82, 2], [84, 2], [86, 4], [84, 4]],
  [[82, 2], [82, 2], [84, 2], [82, 2], [81, 2], [79, 2], [77, 4]],
  [[79, 2], [82, 2], [84, 2], [86, 2], [88, 4], [86, 2], [84, 2]],
  [[86, 2], [84, 2], [81, 2], [77, 2], [81, 4], [84, 4]],
  [[82, 2], [81, 2], [79, 2], [77, 2], [74, 4], [77, 4]],
  [[76, 2], [79, 2], [82, 2], [79, 2], [84, 2], [82, 2], [79, 2], [76, 2]],
  [[77, 6], [81, 2], [77, 4], [0, 4]],
];

/** Every note of the loop, in start order. */
export function buildScore(): Note[] {
  const notes: Note[] = [];
  for (let bar = 0; bar < BARS; bar++) {
    const start = bar * STEPS_PER_BAR;
    let at = 0;
    for (const [midi, length] of LEAD[bar]) {
      if (midi > 0) notes.push({ voice: 'lead', midi, step: start + at, length, gain: 0.13 });
      at += length;
    }
    const root = ROOTS[bar];
    const chord = CHORDS[bar];
    for (let beat = 0; beat < 4; beat++) {
      const step = start + beat * 4;
      if (beat % 2 === 0) {
        // Oom: the root (the fifth on beat 3 now and then) on the beat.
        notes.push({ voice: 'bass', midi: beat === 2 && bar % 4 === 3 ? root + 7 : root, step, length: 3, gain: 0.3 });
      } else {
        // Pah: a short off-beat chord.
        for (const midi of chord) notes.push({ voice: 'pah', midi: midi - 12, step, length: 2, gain: 0.07 });
      }
    }
    // Sparkle: quiet sixteenth notes on the off-beats climbing through the chord an octave up.
    const order = [0, 1, 2, 1];
    order.forEach((i, k) => {
      notes.push({ voice: 'arp', midi: chord[i] + 12, step: start + 2 + k * 4, length: 1, gain: 0.045 });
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
      filter.frequency.value = 2600;
      filter.Q.value = 0.5;
      const limiter = ac.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.knee.value = 8;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.15;
      master.connect(filter).connect(limiter).connect(ac.destination);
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
    master.gain.setValueAtTime(fromZero ? 0.0001 : Math.max(0.0001, master.gain.value), now);
    master.gain.linearRampToValueAtTime(level, now + seconds);
  }

  private schedule(): void {
    const ac = this.ac;
    if (!ac) return;
    const score = SCORE;
    // If the tab stalled the timers, skip ahead instead of firing a burst of late notes.
    if (this.nextTime < ac.currentTime - 0.1) this.nextTime = ac.currentTime + 0.05;
    while (this.nextTime < ac.currentTime + 0.25) {
      for (const note of score) {
        if (note.step === this.nextStep) this.play(ac, note, this.nextTime);
      }
      this.nextTime += STEP_SECONDS;
      this.nextStep = (this.nextStep + 1) % LOOP_STEPS;
    }
  }

  private lead: PeriodicWave | null = null;

  private play(ac: AudioContext, note: Note, time: number): void {
    const master = this.master;
    if (!master) return;
    const osc = ac.createOscillator();
    if (note.voice === 'lead') {
      // A narrow pulse: reedy like a calliope, softer than a plain square wave.
      this.lead ??= pulseWave(ac, 0.25);
      osc.setPeriodicWave(this.lead);
    } else {
      osc.type = 'triangle';
    }
    osc.frequency.setValueAtTime(midiToFreq(note.midi), time);
    const env = ac.createGain();
    const length = note.length * STEP_SECONDS;
    const attack = note.voice === 'arp' || note.voice === 'pah' ? 0.006 : 0.02;
    const release = note.voice === 'arp' ? 0.12 : note.voice === 'pah' ? 0.06 : 0.08;
    const sustain = note.voice === 'arp' ? 0.2 : note.voice === 'pah' ? 0.4 : 0.7;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(note.gain, time + attack);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, note.gain * sustain), time + Math.max(attack + 0.01, length * 0.9));
    env.gain.exponentialRampToValueAtTime(0.0001, time + length + release);
    osc.connect(env).connect(master);
    osc.start(time);
    osc.stop(time + length + release + 0.05);
  }
}

function pulseWave(ac: AudioContext, duty: number): PeriodicWave {
  const n = 32;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return ac.createPeriodicWave(real, imag);
}

const SCORE = buildScore();

export const music = new MusicPlayer();
