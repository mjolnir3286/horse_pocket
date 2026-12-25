/**
 * Web Audio only, no audio files: a soft music-box loop and small UI sounds. Music and SFX have
 * separate switches. Audio starts on the first tap and pauses while the app is hidden.
 */
export type SfxName = 'click' | 'place' | 'spin' | 'pop';

const STEP = 0.28;
// Two notes per chord tone over C, Am, F, G. 0 is a rest.
export const MELODY: readonly number[] = [
  76, 0, 79, 84, 79, 0, 76, 0, 72, 0, 76, 81, 76, 0, 72, 0,
  69, 0, 72, 77, 81, 0, 77, 0, 71, 74, 79, 0, 83, 79, 74, 0,
];
export const BASS: readonly number[] = [48, 45, 41, 43];

export const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

class Player {
  private ac: AudioContext | null = null;
  private musicOut: GainNode | null = null;
  private sfxOut: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private next = 0;
  private music = true;
  private sfx = true;
  private unlocked = false;
  private listening = false;

  setEnabled(music: boolean, sfx: boolean): void {
    this.music = music;
    this.sfx = sfx;
    this.apply();
  }

  listen(): void {
    if (this.listening || typeof window === 'undefined') return;
    this.listening = true;
    const unlock = () => {
      this.unlocked = true;
      this.apply();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    document.addEventListener('visibilitychange', () => this.apply());
  }

  private context(): AudioContext | null {
    if (!this.ac && typeof AudioContext !== 'undefined') {
      this.ac = new AudioContext();
      this.musicOut = this.ac.createGain();
      this.musicOut.connect(this.ac.destination);
      this.sfxOut = this.ac.createGain();
      this.sfxOut.connect(this.ac.destination);
    }
    return this.ac;
  }

  private apply(): void {
    const play = this.music && this.unlocked && !document.hidden;
    if (play && this.timer === null) {
      const ac = this.context();
      if (!ac) return;
      void ac.resume().catch(() => undefined);
      this.musicOut!.gain.value = 1;
      this.next = ac.currentTime + 0.1;
      this.timer = window.setInterval(() => this.schedule(), 100);
    } else if (!play && this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
      if (this.musicOut) this.musicOut.gain.value = 0;
    }
  }

  private tone(out: AudioNode, t: number, freq: number, length: number, gain: number, type: OscillatorType = 'sine', endFreq = freq): void {
    const ac = this.ac!;
    const osc = ac.createOscillator();
    const env = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + length);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(env).connect(out);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  private schedule(): void {
    const ac = this.ac!;
    const out = this.musicOut!;
    while (this.next < ac.currentTime + 0.4) {
      const at = this.step % MELODY.length;
      const note = MELODY[at];
      if (note) {
        this.tone(out, this.next, midiToFreq(note), 1.1, 0.045);
        this.tone(out, this.next, midiToFreq(note) * 3, 0.3, 0.008);
      }
      if (at % 4 === 0) this.tone(out, this.next, midiToFreq(BASS[Math.floor(at / 8) % BASS.length] + (at % 8 ? 7 : 0)), 0.9, 0.05, 'triangle');
      this.next += STEP;
      this.step++;
    }
  }

  play(name: SfxName): void {
    if (!this.sfx) return;
    const ac = this.context();
    if (!ac) return;
    if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
    const out = this.sfxOut!;
    const t = ac.currentTime + 0.005;
    if (name === 'click') this.tone(out, t, 660, 0.05, 0.08, 'triangle');
    else if (name === 'place') this.tone(out, t, 260, 0.14, 0.18, 'sine', 120);
    else if (name === 'pop') this.tone(out, t, 420, 0.1, 0.2, 'sine', 900);
    else [523, 659, 784, 1047].forEach((f, i) => this.tone(out, t + i * 0.06, f, 0.25, 0.07));
  }
}

export const audio = new Player();
