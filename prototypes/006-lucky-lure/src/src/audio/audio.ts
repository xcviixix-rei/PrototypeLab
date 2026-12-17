// Procedural Web Audio: every SFX in GDD §12 plus a stem-based music loop whose layers follow
// the streak tier. Real recorded sounds can replace any of these later via ASSETS.md.

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private music!: GainNode;
  private stems: GainNode[] = [];
  private noiseBuf!: AudioBuffer;
  private reelNode: { osc: OscillatorNode; lfo: OscillatorNode; g: GainNode } | null = null;
  private nextStep = 0;
  private step = 0;

  private musicTimer = 0;
  vol = { master: 0.8, sfx: 0.9, music: 0.6 };

  /** Must be called from a user gesture. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.connect(this.master);
    for (let i = 0; i < 5; i++) { const g = ctx.createGain(); g.gain.value = i === 0 ? 1 : 0; g.connect(this.music); this.stems.push(g); }
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolume();
    this.nextStep = ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.schedule(), 50);
  }

  applyVolume() {
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.sfx.gain.value = this.vol.sfx;
    this.music.gain.value = this.vol.music * 0.55;
  }

  private keyShift = 0;
  /** Each zone plays the loop in its own key. */
  setZone(i: number) { this.keyShift = [0, 2, -3, -5, -7][i] ?? 0; }

  gull() { if (!this.ok()) return; this.tone('sawtooth', 1400, 900, 0.12, 0.06); this.tone('sawtooth', 1500, 1000, 0.14, 0.05, 0.13); }
  whoosh() { if (!this.ok()) return; this.noise(0.45, 0.25, 'bandpass', 400, 2400, 0, 1.2); }
  curse() { if (!this.ok()) return; [0, 1, 6].forEach((s, i) => this.tone('sawtooth', mtof(50 + s), mtof(48 + s), 0.5, 0.06, i * 0.05)); }
  prestige() {
    if (!this.ok()) return;
    this.noise(2.2, 0.25, 'lowpass', 300, 3000, 0, 0.7);
    [0, 7, 12, 16, 19, 24].forEach((s, i) => this.tone('sine', mtof(60 + s), mtof(60 + s), 1.4, 0.1, 0.3 + i * 0.12));
  }

  setTier(t: number) {

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.stems.forEach((g, i) => g.gain.setTargetAtTime(i <= t ? 1 : 0, now, 0.6));
  }

  // ------------------------------------------------------------------ building blocks

  private env(g: GainNode, t: number, a: number, peak: number, d: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at = 0, dest?: AudioNode) {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    this.env(g, t, 0.005, vol, dur);
    o.connect(g).connect(dest ?? this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  private noise(dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, at = 0, q = 1, dest?: AudioNode) {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain();
    this.env(g, t, 0.004, vol, dur);
    s.connect(f).connect(g).connect(dest ?? this.sfx);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  private ok() { return !!this.ctx && this.ctx.state === 'running'; }

  // ------------------------------------------------------------------ SFX

  cast() { if (!this.ok()) return; this.noise(0.28, 0.25, 'bandpass', 500, 2600, 0, 2.5); }
  plop() { if (!this.ok()) return; this.tone('sine', 700, 140, 0.14, 0.35); this.noise(0.12, 0.15, 'lowpass', 1800, 300); }
  bloop(n: number, effective: boolean) {
    if (!this.ok()) return;
    if (!effective) { this.tone('sine', 300, 260, 0.05, 0.06); return; }
    const m = 62 + PENTA[Math.min(PENTA.length - 1, n)];
    this.tone('sine', mtof(m) * 1.02, mtof(m), 0.09, 0.22);
    this.tone('triangle', mtof(m + 12), mtof(m + 12) * 0.98, 0.05, 0.05);
  }
  bite() { if (!this.ok()) return; this.tone('square', 1320, 1320, 0.03, 0.05); this.noise(0.08, 0.12, 'bandpass', 900, 500, 0, 3); }
  goldPull() { if (!this.ok()) return; this.tone('triangle', mtof(79), mtof(86), 0.1, 0.16); }
  tick() { if (!this.ok()) return; this.tone('square', 2200, 2200, 0.02, 0.05); }
  hook(perfect: boolean) {
    if (!this.ok()) return;
    this.noise(0.09, 0.3, 'highpass', 1800, 5000, 0, 0.7);
    this.tone('triangle', 500, 1100, 0.08, 0.2);
    if (perfect) [0, 4, 7, 12].forEach((s, i) => this.tone('sine', mtof(84 + s), mtof(84 + s), 0.35, 0.12, i * 0.035));
  }
  miss() { if (!this.ok()) return; this.tone('triangle', 520, 380, 0.12, 0.18); this.tone('triangle', 390, 260, 0.2, 0.16, 0.12); }
  /** A hook off the gold: the streak ends on a soft step down, or is forgiven on a single note. */
  slip(forgiven: boolean) { if (!this.ok()) return; this.tone('sine', 440, 440, 0.12, 0.1); if (!forgiven) this.tone('sine', 330, 294, 0.22, 0.1, 0.1); }
  splash(big: number) { if (!this.ok()) return; this.noise(0.25 + big * 0.2, 0.22 + big * 0.1, 'lowpass', 3500, 400); }
  coin(n = 1) {
    if (!this.ok()) return;
    for (let i = 0; i < Math.min(n, 8); i++) {
      const at = i * 0.05;
      this.tone('square', mtof(83), mtof(83), 0.05, 0.05, at);
      this.tone('square', mtof(88), mtof(88), 0.09, 0.05, at + 0.05);
    }
  }
  stinger(rarity: number) {
    if (!this.ok() || rarity < 1) return;
    const seq = [[0, 7], [0, 4, 7], [0, 4, 7, 12], [0, 4, 7, 11, 14], [0, 4, 7, 12, 16, 19], [0, 4, 7, 12, 16, 19, 24, 28]][rarity];
    const base = [72, 72, 74, 76, 77, 79][rarity];
    seq.forEach((s, i) => {
      this.tone('triangle', mtof(base + s), mtof(base + s), 0.25 + rarity * 0.05, 0.14, i * 0.07);
      if (rarity >= 3) this.tone('sine', mtof(base + s + 12), mtof(base + s + 12), 0.4, 0.06, i * 0.07 + 0.02);
    });
    if (rarity >= 4) this.noise(1.2, 0.08, 'highpass', 6000, 9000, 0.1, 0.5);
  }
  click() { if (!this.ok()) return; this.tone('triangle', 900, 700, 0.04, 0.12); }
  buy() { if (!this.ok()) return; [0, 7, 12].forEach((s, i) => this.tone('square', mtof(76 + s), mtof(76 + s), 0.08, 0.06, i * 0.05)); }
  unlock() { if (!this.ok()) return; [0, 4, 7, 12, 16].forEach((s, i) => this.tone('triangle', mtof(72 + s), mtof(72 + s), 0.3, 0.13, i * 0.08)); }
  sonar() { if (!this.ok()) return; this.tone('sine', 1320, 1300, 0.9, 0.14); this.tone('sine', 1320, 1300, 0.5, 0.05, 0.45); }
  rumble(vol = 0.35) { if (!this.ok()) return; this.noise(2.4, vol, 'lowpass', 140, 60, 0, 1.5); this.tone('sine', 42, 30, 2.4, vol * 0.6); }
  roar() { if (!this.ok()) return; this.noise(1.6, 0.4, 'lowpass', 600, 120, 0, 2); [0, 3, 6].forEach((s, i) => this.tone('sawtooth', mtof(31 + s), mtof(26 + s), 1.6, 0.08, i * 0.04)); }
  horn() {
    if (!this.ok()) return;
    [0, 0.28].forEach((at, i) => { this.tone('sawtooth', mtof(60 + i * 7), mtof(60 + i * 7), 0.35, 0.08, at); this.tone('sawtooth', mtof(67 + i * 7), mtof(67 + i * 7), 0.35, 0.06, at); });
  }
  streakTier() { if (!this.ok()) return; [0, 5, 9, 12].forEach((s, i) => this.tone('sine', mtof(79 + s), mtof(79 + s), 0.2, 0.1, i * 0.05)); }
  snap() { if (!this.ok()) return; this.noise(0.08, 0.4, 'highpass', 3000, 6000); this.tone('sawtooth', 300, 60, 0.3, 0.15, 0.02); }

  reel(on: boolean, tension = 0.5) {
    if (!this.ctx) return;
    if (on && !this.reelNode) {
      const c = this.ctx;
      const osc = c.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 90;
      const lfo = c.createOscillator(); lfo.frequency.value = 18;
      const lg = c.createGain(); lg.gain.value = 30; lfo.connect(lg).connect(osc.frequency);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.5;
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.1, c.currentTime, 0.05);
      osc.connect(f).connect(g).connect(this.sfx);
      osc.start(); lfo.start();
      this.reelNode = { osc, lfo, g };
    }
    if (this.reelNode) {
      if (on) this.reelNode.osc.frequency.setTargetAtTime(70 + tension * 120, this.ctx.currentTime, 0.05);
      else {
        const n = this.reelNode; this.reelNode = null;
        n.g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
        setTimeout(() => { n.osc.stop(); n.lfo.stop(); }, 300);
      }
    }
  }

  // ------------------------------------------------------------------ music (100 BPM, 16th-note steps)

  private schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const spb = 60 / 100 / 4;
    while (this.nextStep < c.currentTime + 0.15) {
      this.playStep(this.step, this.nextStep);
      this.step = (this.step + 1) % 64;
      this.nextStep += spb;
    }
  }

  private playStep(step: number, t: number) {
    const c = this.ctx!;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    // C – Am – F – G, sunny surf-pop.
    const roots = [48, 45, 41, 43];
    const chords = [[0, 4, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7]];
    const root = roots[bar] + this.keyShift;
    const at = t - c.currentTime;

    // Stem 0: soft pad + offbeat plucks (always on).
    if (s === 0) chords[bar].forEach(iv => this.pad(mtof(root + 12 + iv), 2.3, 0.035, at, this.stems[0]));
    if (s % 4 === 2) this.pluck(mtof(root + 24 + chords[bar][((s / 4) | 0) % 3]), 0.05, at, this.stems[0]);
    // Stem 1: percussion.
    if (s % 4 === 0) this.kick(at, this.stems[1]);
    if (s % 2 === 1) this.noise(0.04, 0.05, 'highpass', 7000, 9000, at, 0.7, this.stems[1]);
    if (s === 4 || s === 12) this.noise(0.12, 0.12, 'bandpass', 1800, 900, at, 0.8, this.stems[1]);
    // Stem 2: bass.
    if ([0, 3, 6, 8, 10, 14].includes(s)) this.tone('triangle', mtof(root - 12 + (s === 10 ? 7 : 0)), mtof(root - 12 + (s === 10 ? 7 : 0)), 0.18, 0.2, at, this.stems[2]);
    // Stem 3: lead melody.
    const mel = [12, -1, 16, -1, 19, -1, 16, 14, 12, -1, 9, -1, 12, -1, -1, -1];
    if (mel[s] >= 0) this.pluck(mtof(root + 24 + mel[s]), 0.06, at, this.stems[3], 'square');
    // Stem 4: sparkle arps.
    if (s % 2 === 0) this.tone('sine', mtof(root + 36 + chords[bar][(s / 2) % 3] + (s % 8 === 0 ? 12 : 0)), mtof(root + 36), 0.12, 0.03, at, this.stems[4]);
  }

  private pad(f: number, dur: number, vol: number, at: number, dest: AudioNode) {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
    for (const det of [-6, 6]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.1);
    }
    lp.connect(g).connect(dest);
  }

  private pluck(f: number, vol: number, at: number, dest: AudioNode, type: OscillatorType = 'triangle') {
    this.tone(type, f, f, 0.16, vol, at, dest);
  }

  private kick(at: number, dest: AudioNode) { this.tone('sine', 140, 45, 0.16, 0.35, at, dest); }

  dispose() { clearInterval(this.musicTimer); this.ctx?.close(); }
}
