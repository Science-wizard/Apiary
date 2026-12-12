// Apiary hum — a WebAudio hive hum whose pitch tracks hive health.
// Healthy colonies hum bright and steady (~210 Hz); stressed, mite-heavy
// colonies sag lower and rougher. Spec: "Pitch hum rises/falls with hive health."

export class HiveHum {
  constructor() {
    this.ctx = null;
    this.on = false;
    this.health = 80;
    this.analyser = null;
  }

  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.master.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    // Main sawtooth hum through a lowpass — the chesty thrum of a hive.
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 900;
    this.filter.Q.value = 0.8;
    this.filter.connect(this.master);

    this.osc = ctx.createOscillator();
    this.osc.type = 'sawtooth';
    this.osc.frequency.value = 200;
    this.oscGain = ctx.createGain();
    this.oscGain.gain.value = 0.16;
    this.osc.connect(this.oscGain);
    this.oscGain.connect(this.filter);
    this.osc.start();

    // Sub sine for body.
    this.sub = ctx.createOscillator();
    this.sub.type = 'sine';
    this.sub.frequency.value = 100;
    this.subGain = ctx.createGain();
    this.subGain.gain.value = 0.22;
    this.sub.connect(this.subGain);
    this.subGain.connect(this.filter);
    this.sub.start();

    // Wingbeat AM (~21 Hz) — the buzzing shimmer on top.
    this.am = ctx.createOscillator();
    this.am.frequency.value = 21;
    this.amGain = ctx.createGain();
    this.amGain.gain.value = 0.055;
    this.am.connect(this.amGain);
    this.amGain.connect(this.oscGain.gain);
    this.am.start();

    // Optional dissonant second voice that fades in when health is poor.
    this.osc2 = ctx.createOscillator();
    this.osc2.type = 'triangle';
    this.osc2.frequency.value = 303;
    this.osc2Gain = ctx.createGain();
    this.osc2Gain.gain.value = 0;
    this.osc2.connect(this.osc2Gain);
    this.osc2Gain.connect(this.filter);
    this.osc2.start();

    // Gentle filtered noise — air movement, fanning wings.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }
    this.noise = ctx.createBufferSource();
    this.noise.buffer = buf;
    this.noise.loop = true;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0.05;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 480;
    nf.Q.value = 0.6;
    this.noise.connect(nf);
    nf.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    this.noise.start();
  }

  targetFreq() {
    // 148 Hz (failing) → 238 Hz (thriving). The spec, made literal.
    return 148 + (this.health / 100) * 90;
  }

  setHealth(h) {
    this.health = Math.max(0, Math.min(100, h));
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = this.targetFreq();
    this.osc.frequency.setTargetAtTime(f, t, 0.6);
    this.sub.frequency.setTargetAtTime(f / 2, t, 0.6);
    this.osc2.frequency.setTargetAtTime(f * 1.515, t, 0.6);
    this.am.frequency.setTargetAtTime(17 + (this.health / 100) * 8, t, 0.8);
    // Dissonance creeps in as health falls below ~45.
    const rough = Math.max(0, (45 - this.health) / 45);
    this.osc2Gain.gain.setTargetAtTime(rough * 0.07, t, 0.8);
    this.filter.frequency.setTargetAtTime(650 + this.health * 3.4, t, 0.8);
  }

  toggle() {
    this.ensure();
    if (!this.ctx) return false;
    this.ctx.resume();
    this.on = !this.on;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.on ? 0.5 : 0, t, 0.4);
    if (this.on) this.setHealth(this.health);
    return this.on;
  }

  getWaveform() {
    if (!this.ctx || !this.on || !this.analyser) return null;
    const arr = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(arr);
    return arr;
  }
}
