/* Звук дороги: колёса, вода, мост, рынок, кузница */
window.VT = window.VT || {};

VT.Audio = {
  ctx: null,
  master: null,
  nodes: {},
  started: false,

  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.ctx.destination);
  },

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    if (!this.started && this.ctx) {
      this.started = true;
      this._ambience();
    }
  },

  _noiseBuffer() {
    const n = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  },

  _ambience() {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this._noiseBuffer();
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 180;
    bp.Q.value = 0.6;
    const g = c.createGain();
    g.gain.value = 0.15;
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start();
    this.nodes.rumble = { src, bp, g };

    const wind = c.createBufferSource();
    wind.buffer = this._noiseBuffer();
    wind.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 800;
    const wg = c.createGain();
    wg.gain.value = 0.03;
    wind.connect(hp); hp.connect(wg); wg.connect(this.master);
    wind.start();
    this.nodes.wind = { src: wind, g: wg };
  },

  setTravel(speed, onBridge, nearWater, inMarket, nearForge) {
    if (!this.nodes.rumble) return;
    const t = this.ctx.currentTime;
    const s = Math.min(1, speed);
    this.nodes.rumble.g.gain.setTargetAtTime(0.04 + s * 0.22, t, 0.15);
    this.nodes.rumble.bp.frequency.setTargetAtTime(onBridge ? 90 : 180 + s * 80, t, 0.12);
    this.nodes.wind.g.gain.setTargetAtTime(0.02 + s * 0.04, t, 0.2);
    this._tone("water", nearWater ? 0.06 : 0, 220, "sine");
    this._tone("market", inMarket ? 0.04 : 0, 440, "triangle");
    this._tone("forge", nearForge ? 0.05 : 0, 70, "sawtooth");
  },

  _tone(key, vol, freq, type) {
    if (!this.ctx) return;
    if (!this.nodes[key]) {
      const o = this.ctx.createOscillator();
      o.type = type; o.frequency.value = freq;
      const g = this.ctx.createGain(); g.gain.value = 0;
      o.connect(g); g.connect(this.master); o.start();
      this.nodes[key] = { o, g };
    }
    this.nodes[key].g.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.25);
  },

  click() {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.value = 520;
    g.gain.value = 0.08;
    o.connect(g); g.connect(this.master);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
    o.stop(this.ctx.currentTime + 0.09);
  },

  hit() {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "square"; o.frequency.value = 90;
    g.gain.value = 0.14;
    o.connect(g); g.connect(this.master);
    o.start();
    o.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
    o.stop(this.ctx.currentTime + 0.22);
  },

  coins() {
    if (!this.ctx) return;
    [880, 1100, 1320].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.value = f;
      g.gain.value = 0.05;
      o.connect(g); g.connect(this.master);
      const t = this.ctx.currentTime + i * 0.05;
      o.start(t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.stop(t + 0.13);
    });
  }
};
