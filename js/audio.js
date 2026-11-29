// 효과음 — Web Audio로 직접 합성 (휘슬·환호·킥)
'use strict';
const SFX = {
  ctx: null, on: true, noise: null, master: null, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.6; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
    } catch (e) { this.ctx = null; }
  },
  env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  },
  play(name, v) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    if (this.last[name] && t - this.last[name] < 0.04) return;
    this.last[name] = t;
    const out = this.master;
    const osc = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; return o; };
    const gain = () => c.createGain();
    const noise = () => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; return s; };
    if (name === 'kick' || name === 'tackle') {
      const k = U.clamp((v || 10) / 24, 0.25, 1);
      const o = osc('sine', 160), g = gain();
      o.frequency.setValueAtTime(name === 'tackle' ? 120 : 170, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.09);
      this.env(g, t, 0.004, 0.55 * k, 0.01, 0.09);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.15);
      const n = noise(), f = c.createBiquadFilter(), g2 = gain();
      f.type = name === 'tackle' ? 'lowpass' : 'highpass'; f.frequency.value = name === 'tackle' ? 900 : 2500;
      this.env(g2, t, 0.002, 0.18 * k, 0.005, name === 'tackle' ? 0.12 : 0.03);
      n.connect(f); f.connect(g2); g2.connect(out); n.start(t); n.stop(t + 0.2);
    } else if (name === 'whistle' || name === 'whistleEnd') {
      const seq = name === 'whistle' ? [[0, 0.28]] : [[0, 0.3], [0.42, 0.3], [0.84, 0.75]];
      for (const [dt, dur] of seq) {
        const t0 = t + dt;
        const g = gain(); this.env(g, t0, 0.02, 0.16, dur - 0.06, 0.05); g.connect(out);
        const lfo = osc('sine', 32), lg = gain(); lg.gain.value = 70; lfo.connect(lg);
        for (const f0 of [2650, 2705]) {
          const o = osc('sine', f0); lg.connect(o.frequency); o.connect(g); o.start(t0); o.stop(t0 + dur + 0.05);
        }
        lfo.start(t0); lfo.stop(t0 + dur + 0.05);
      }
    } else if (name === 'goal' || name === 'cheer' || name === 'groan') {
      const dur = name === 'groan' ? 1.0 : 2.4;
      const n = noise(), f = c.createBiquadFilter(), g = gain();
      f.type = 'bandpass'; f.frequency.value = name === 'groan' ? 500 : 1100; f.Q.value = 0.6;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(name === 'groan' ? 0.18 : 0.32, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + dur + 0.1);
      if (name !== 'groan') {
        for (let i = 0; i < 5; i++) {
          const o = osc('sawtooth', 300 + Math.random() * 250), g2 = gain(), lp = c.createBiquadFilter();
          lp.type = 'lowpass'; lp.frequency.value = 1400;
          const t0 = t + 0.05 + Math.random() * 0.3;
          o.frequency.setValueAtTime(o.frequency.value, t0);
          o.frequency.linearRampToValueAtTime(o.frequency.value * 1.5, t0 + 0.6);
          this.env(g2, t0, 0.08, 0.025, 0.5, 0.6);
          o.connect(lp); lp.connect(g2); g2.connect(out); o.start(t0); o.stop(t0 + 1.4);
        }
      }
    } else if (name === 'post') {
      for (const f0 of [880, 1320, 2100]) {
        const o = osc('triangle', f0), g = gain();
        this.env(g, t, 0.002, 0.12, 0.01, 0.4);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.5);
      }
    } else if (name === 'click') {
      const o = osc('square', 1200), g = gain();
      this.env(g, t, 0.001, 0.05, 0.005, 0.03);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.06);
    }
  },
};
