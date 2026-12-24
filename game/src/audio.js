// Synthesised sound for Emberfall Vale. No audio files: every blip, chime,
// engine hum and splash is a WebAudio oscillator or filtered noise burst.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.ambientTimer = 0;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.5 : 0;
    return this.enabled;
  }

  tone(freq, dur = 0.15, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!this.enabled) return;
    this.resume();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur = 0.2, gain = 0.1, filterFreq = 900, delay = 0) {
    if (!this.enabled) return;
    this.resume();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  step(sprinting) {
    this.noise(0.07, sprinting ? 0.05 : 0.03, 500);
  }

  pickup() {
    this.tone(880, 0.12, 'sine', 0.14);
    this.tone(1318, 0.18, 'sine', 0.12, null, 0.07);
  }

  coin() {
    this.tone(1568, 0.09, 'square', 0.05);
    this.tone(2093, 0.16, 'square', 0.045, null, 0.06);
  }

  questDone() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, null, i * 0.09));
  }

  questNew() {
    this.tone(659, 0.14, 'triangle', 0.12);
    this.tone(988, 0.2, 'triangle', 0.11, null, 0.1);
  }

  talk() {
    this.tone(440 + Math.random() * 160, 0.08, 'sine', 0.07);
  }

  doorBell() {
    this.tone(1175, 0.3, 'sine', 0.1);
    this.tone(880, 0.4, 'sine', 0.09, null, 0.12);
  }

  splash() {
    this.noise(0.35, 0.12, 700);
  }

  bump() {
    this.tone(110, 0.16, 'sine', 0.18, 60);
    this.noise(0.1, 0.07, 400);
  }

  horn() {
    this.tone(392, 0.28, 'square', 0.06);
    this.tone(494, 0.28, 'square', 0.05);
  }

  firework() {
    this.noise(0.5, 0.14, 1600);
    this.tone(180, 0.4, 'sine', 0.12, 60);
  }

  clockChime() {
    this.tone(784, 0.7, 'sine', 0.1);
    this.tone(587, 0.9, 'sine', 0.09, null, 0.35);
  }

  setEngine(on, speedRatio = 0) {
    if (!this.enabled) on = false;
    if (on) {
      this.resume();
      if (!this.ctx) return;
      if (!this.engineOsc) {
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0.0;
        this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
        this.engineOsc.start();
      }
      const freq = 55 + Math.abs(speedRatio) * 150;
      this.engineOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.08);
      this.engineGain.gain.setTargetAtTime(0.035 + Math.abs(speedRatio) * 0.03, this.ctx.currentTime, 0.1);
    } else if (this.engineOsc && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  // Gentle birdsong by day, crickets by night, called from the main loop.
  ambient(dt, hour, weather) {
    if (!this.enabled || !this.ctx) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = 2.4 + Math.random() * 3.6;
    if (weather === 'rain') {
      this.noise(1.4, 0.025, 2400);
      return;
    }
    if (hour > 6.5 && hour < 18.5) {
      const base = 2100 + Math.random() * 900;
      this.tone(base, 0.09, 'sine', 0.025, base * 1.25);
      this.tone(base * 1.12, 0.08, 'sine', 0.02, base * 0.9, 0.13);
    } else {
      for (let i = 0; i < 3; i++) this.tone(4200, 0.05, 'sine', 0.012, null, i * 0.11);
    }
  }
}
