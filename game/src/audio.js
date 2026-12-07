// Synthesized match-day sound: whistle, kicks, post, and a crowd that
// swells when the ball crosses the line. No audio files, all WebAudio.

export class MatchAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.crowdGain = null;
    this.muted = false;
  }

  // Browsers only start audio after a gesture; called on first key/click.
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.context.destination);
    this.startCrowdBed();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  noiseBuffer(seconds) {
    const rate = this.context.sampleRate;
    const buffer = this.context.createBuffer(1, rate * seconds, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // A low, filtered murmur that runs under the whole match.
  startCrowdBed() {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer(3);
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.45;
    this.crowdGain = this.context.createGain();
    this.crowdGain.gain.value = 0.035;
    source.connect(filter).connect(this.crowdGain).connect(this.master);
    source.start();
  }

  crowdSwell(strength = 1) {
    if (!this.context || !this.crowdGain) return;
    const now = this.context.currentTime;
    const gain = this.crowdGain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0.035 + 0.3 * strength, now + 0.18);
    gain.exponentialRampToValueAtTime(0.04, now + 2.6);
  }

  tone(frequency, seconds, type = 'sine', volume = 0.2, slideTo = null) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  thump(volume = 0.35, pitch = 130) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer(0.12);
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = pitch * 4;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
    this.tone(pitch, 0.12, 'sine', volume * 0.7, pitch * 0.55);
  }

  pass() { this.thump(0.16, 180); }
  shoot(power) { this.thump(0.3 + power * 0.35, 105); }
  tackle() { this.thump(0.22, 90); }
  bounce() { this.thump(0.08, 220); }
  post() { this.tone(1240, 0.5, 'triangle', 0.16, 1180); this.crowdSwell(0.45); }
  save() { this.thump(0.28, 140); this.crowdSwell(0.55); }

  whistle(blasts = 1) {
    if (!this.context) return;
    for (let i = 0; i < blasts; i++) {
      const start = this.context.currentTime + i * 0.34;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      const lfo = this.context.createOscillator();
      const lfoGain = this.context.createGain();
      lfo.frequency.value = 38;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.03);
      gain.gain.setValueAtTime(0.07, start + (blasts > 1 && i === blasts - 1 ? 0.55 : 0.2));
      gain.gain.exponentialRampToValueAtTime(0.001, start + (blasts > 1 && i === blasts - 1 ? 0.65 : 0.27));
      osc.connect(gain).connect(this.master);
      osc.start(start);
      lfo.start(start);
      osc.stop(start + 0.7);
      lfo.stop(start + 0.7);
    }
  }

  goal(forPlayer) {
    this.crowdSwell(forPlayer ? 1 : 0.65);
    if (forPlayer) {
      [523, 659, 784, 1046].forEach((note, i) => {
        setTimeout(() => this.tone(note, 0.32, 'triangle', 0.14), i * 110);
      });
    }
  }
}
