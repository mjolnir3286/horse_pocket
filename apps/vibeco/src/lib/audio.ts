/** Small synthesized sounds. No audio files. */
let context: AudioContext | null = null;
let music: number | null = null;

function ctx(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
  return context;
}

export function tone(frequency: number, seconds = 0.08, type: OscillatorType = 'square', volume = 0.04): void {
  const audio = ctx();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + seconds);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + seconds);
}

export type Sound = 'key' | 'buy' | 'ship' | 'bug';
export function playSound(sound: Sound): void {
  if (sound === 'key') tone(520 + Math.random() * 120, 0.04);
  else if (sound === 'buy') tone(880, 0.1, 'triangle', 0.08);
  else if (sound === 'bug') tone(180, 0.15, 'sawtooth');
  else [523, 659, 784, 1047].forEach((f, i) => window.setTimeout(() => tone(f, 0.18, 'square'), i * 90));
}

const TUNE = [262, 0, 330, 392, 0, 330, 294, 0, 349, 440, 0, 349, 262, 330, 392, 0];
export function setMusic(on: boolean): void {
  if (!on) {
    if (music !== null) window.clearInterval(music);
    music = null;
    return;
  }
  if (music !== null) return;
  let step = 0;
  music = window.setInterval(() => {
    const note = TUNE[step++ % TUNE.length]!;
    if (note && !document.hidden) tone(note, 0.22, 'triangle', 0.025);
  }, 280);
}
