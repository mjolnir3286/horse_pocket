/*
 * Bleat's microphone capture (#154). Runs in the audio thread: turns the mic's audio into 16 kHz mono and
 * posts it to the app about 8 times a second, with the loudness for the level meter. Nothing is stored.
 */
class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0;
    this.out = new Float32Array(2048);
    this.n = 0;
    this.sumSq = 0;
    this.count = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const ch = input[0];
    for (let i = 0; i < ch.length; i++) {
      let v = ch[i];
      for (let c = 1; c < input.length; c++) v += input[c][i];
      v /= input.length;
      this.sumSq += v * v;
      this.count++;
      this.pos += 1;
      while (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        this.out[this.n++] = v;
        if (this.n === this.out.length) {
          const level = Math.sqrt(this.sumSq / Math.max(1, this.count));
          this.port.postMessage({ samples: this.out, level }, [this.out.buffer]);
          this.out = new Float32Array(2048);
          this.n = 0;
          this.sumSq = 0;
          this.count = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor('bleat-capture', CaptureProcessor);
