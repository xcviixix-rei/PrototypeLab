/** Sound effects, all made with WebAudio. Game code only knows the names in SOUNDS. */
export type SoundName =
  | 'whoosh' | 'thud' | 'jab' | 'kick' | 'throw' | 'burnDash' | 'burnJump' | 'burnSlam' | 'steal' | 'refill' | 'drop'
  | 'hurt' | 'kill' | 'swap' | 'jump' | 'land' | 'warn' | 'pit' | 'slam' | 'win' | 'lose' | 'ui'
  | 'whip' | 'whipHit' | 'knifeThrow' | 'stab' | 'burnPull' | 'burnSwap' | 'refuse' | 'block' | 'boom' | 'charge' | 'bounce'
  | 'palmWave' | 'stillness' | 'creak' | 'crumbleFall' | 'fenceWarn' | 'fenceHit' | 'fenceOn'
  | 'subHit' | 'glint' | 'stealLand' | 'burnRoar' | 'gold' | 'tick' | 'stamp' | 'confirm';

type Fn = (a: AudioContext, t: number, out: AudioNode) => void;

/** Pitch multiplier of the sound being made right now: a few percent either way, so repeated hits do not sound copied. */
let pitch = 1;
function tone(a: AudioContext, out: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, dur: number, gain: number) {
  const o = a.createOscillator(), g = a.createGain();
  f0 *= pitch; f1 *= pitch;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf: AudioBuffer | null = null;
function noise(a: AudioContext, out: AudioNode, t: number, dur: number, f0: number, f1: number, gain: number, q = 1) {
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; } }
  const src = a.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  f0 *= pitch; f1 *= pitch;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  const g = a.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(out); src.start(t); src.stop(t + dur + 0.02);
}

export const SOUNDS: Record<SoundName, Fn> = {
  whoosh: (a, t, o) => noise(a, o, t, 0.12, 900, 2400, 0.12, 0.8),
  thud: (a, t, o) => { tone(a, o, t, 'sine', 140, 50, 0.16, 0.5); noise(a, o, t, 0.06, 500, 200, 0.2); },
  jab: (a, t, o) => { tone(a, o, t, 'square', 320, 120, 0.07, 0.18); noise(a, o, t, 0.07, 1800, 700, 0.3); },
  kick: (a, t, o) => { tone(a, o, t, 'sawtooth', 260, 70, 0.16, 0.25); noise(a, o, t, 0.1, 1200, 400, 0.3); },
  throw: (a, t, o) => { tone(a, o, t, 'sine', 120, 40, 0.28, 0.6); noise(a, o, t, 0.18, 700, 150, 0.4); },
  burnDash: (a, t, o) => noise(a, o, t, 0.25, 600, 4200, 0.3, 1.5),
  burnJump: (a, t, o) => { tone(a, o, t, 'triangle', 220, 900, 0.3, 0.25); noise(a, o, t, 0.22, 500, 2600, 0.15); },
  burnSlam: (a, t, o) => { tone(a, o, t, 'sine', 90, 35, 0.4, 0.7); noise(a, o, t + 0.0, 0.3, 900, 80, 0.5); },
  steal: (a, t, o) => { tone(a, o, t, 'square', 520, 1040, 0.08, 0.14); tone(a, o, t + 0.07, 'square', 780, 1560, 0.1, 0.14); },
  refill: (a, t, o) => tone(a, o, t, 'square', 700, 1100, 0.1, 0.12),
  drop: (a, t, o) => { tone(a, o, t, 'square', 400, 800, 0.1, 0.16); tone(a, o, t + 0.09, 'square', 600, 1200, 0.14, 0.16); },
  hurt: (a, t, o) => { tone(a, o, t, 'sawtooth', 300, 80, 0.25, 0.3); noise(a, o, t, 0.15, 600, 200, 0.3); },
  kill: (a, t, o) => { tone(a, o, t, 'triangle', 200, 60, 0.22, 0.4); noise(a, o, t, 0.12, 2000, 300, 0.25); },
  swap: (a, t, o) => tone(a, o, t, 'triangle', 600, 400, 0.05, 0.15),
  jump: (a, t, o) => tone(a, o, t, 'sine', 260, 480, 0.1, 0.1),
  land: (a, t, o) => noise(a, o, t, 0.06, 500, 200, 0.15),
  warn: (a, t, o) => tone(a, o, t, 'square', 880, 880, 0.05, 0.07),
  pit: (a, t, o) => tone(a, o, t, 'sine', 500, 60, 0.6, 0.25),
  slam: (a, t, o) => { tone(a, o, t, 'sine', 100, 30, 0.45, 0.7); noise(a, o, t, 0.35, 1400, 90, 0.5); },
  win: (a, t, o) => { [523, 659, 784, 1047].forEach((f, i) => tone(a, o, t + i * 0.09, 'square', f, f, 0.16, 0.12)); },
  lose: (a, t, o) => { [330, 262, 196].forEach((f, i) => tone(a, o, t + i * 0.14, 'sawtooth', f, f * 0.9, 0.22, 0.14)); },
  ui: (a, t, o) => tone(a, o, t, 'triangle', 700, 900, 0.05, 0.1),
  whip: (a, t, o) => { noise(a, o, t, 0.05, 3000, 6000, 0.3, 2); tone(a, o, t + 0.04, 'square', 1800, 600, 0.05, 0.1); },
  whipHit: (a, t, o) => { tone(a, o, t, 'square', 700, 200, 0.07, 0.16); noise(a, o, t, 0.06, 2600, 900, 0.3); },
  knifeThrow: (a, t, o) => noise(a, o, t, 0.14, 2200, 5200, 0.16, 2.5),
  stab: (a, t, o) => { tone(a, o, t, 'triangle', 900, 260, 0.08, 0.18); noise(a, o, t, 0.05, 3000, 1200, 0.25); },
  burnPull: (a, t, o) => { tone(a, o, t, 'sawtooth', 180, 1100, 0.22, 0.14); noise(a, o, t, 0.2, 500, 3600, 0.25, 1.2); },
  burnSwap: (a, t, o) => { tone(a, o, t, 'triangle', 500, 1000, 0.07, 0.2); tone(a, o, t + 0.07, 'triangle', 1000, 500, 0.07, 0.2); },
  refuse: (a, t, o) => { tone(a, o, t, 'square', 150, 110, 0.12, 0.12); },
  // a clear metal clang: a few inharmonic partials with a short noise tick
  block: (a, t, o) => { tone(a, o, t, 'triangle', 1480, 1380, 0.28, 0.22); tone(a, o, t, 'square', 2190, 2100, 0.12, 0.08); tone(a, o, t, 'sine', 880, 820, 0.3, 0.2); noise(a, o, t, 0.05, 4200, 2200, 0.3, 2); },
  boom: (a, t, o) => { tone(a, o, t, 'sine', 120, 32, 0.5, 0.75); noise(a, o, t, 0.4, 1800, 70, 0.55); },
  charge: (a, t, o) => { noise(a, o, t, 0.3, 300, 1800, 0.35, 0.9); tone(a, o, t, 'sawtooth', 90, 140, 0.3, 0.16); },
  bounce: (a, t, o) => { tone(a, o, t, 'triangle', 700, 1500, 0.1, 0.2); },
  palmWave: (a, t, o) => { tone(a, o, t, 'sine', 200, 90, 0.22, 0.3); noise(a, o, t, 0.2, 400, 1400, 0.18, 0.7); },
  stillness: (a, t, o) => { tone(a, o, t, 'sine', 900, 180, 0.7, 0.2); tone(a, o, t, 'triangle', 450, 90, 0.7, 0.14); },
  fenceWarn: (a, t, o) => { tone(a, o, t, 'square', 1200, 1200, 0.05, 0.06); tone(a, o, t + 0.14, 'square', 1200, 1200, 0.05, 0.06); tone(a, o, t + 0.28, 'square', 1200, 1200, 0.05, 0.06); },
  fenceOn: (a, t, o) => { tone(a, o, t, 'sawtooth', 120, 240, 0.25, 0.1); noise(a, o, t, 0.2, 2500, 5000, 0.12, 2); },
  fenceHit: (a, t, o) => { noise(a, o, t, 0.25, 3000, 600, 0.45, 1.5); tone(a, o, t, 'sawtooth', 700, 90, 0.25, 0.3); },
  creak: (a, t, o) => { tone(a, o, t, 'sawtooth', 110, 150, 0.2, 0.08); noise(a, o, t, 0.25, 300, 700, 0.12, 3); },
  // layers and stings (added in the polish pass)
  subHit: (a, t, o) => { tone(a, o, t, 'sine', 95, 38, 0.2, 0.5); },
  glint: (a, t, o) => { tone(a, o, t, 'triangle', 1568, 2093, 0.12, 0.1); tone(a, o, t + 0.05, 'sine', 2349, 2637, 0.16, 0.08); },
  stealLand: (a, t, o) => { tone(a, o, t, 'square', 660, 990, 0.06, 0.13); tone(a, o, t + 0.05, 'square', 990, 1320, 0.1, 0.13); tone(a, o, t, 'sine', 1320, 1320, 0.18, 0.08); },
  burnRoar: (a, t, o) => { tone(a, o, t, 'sawtooth', 70, 190, 0.3, 0.2); noise(a, o, t, 0.32, 200, 1600, 0.2, 0.7); },
  gold: (a, t, o) => { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(a, o, t + i * 0.075, 'square', f, f, 0.2, 0.1); tone(a, o, t + i * 0.075, 'triangle', f * 2, f * 2, 0.26, 0.06); }); tone(a, o, t + 0.4, 'sine', 2093, 2093, 0.5, 0.07); },
  tick: (a, t, o) => tone(a, o, t, 'square', 1200, 1200, 0.025, 0.05),
  stamp: (a, t, o) => { tone(a, o, t, 'sine', 130, 45, 0.22, 0.6); noise(a, o, t, 0.1, 1400, 200, 0.4); },
  confirm: (a, t, o) => { tone(a, o, t, 'triangle', 520, 780, 0.07, 0.12); tone(a, o, t + 0.06, 'triangle', 780, 1040, 0.09, 0.12); },
  crumbleFall: (a, t, o) => { noise(a, o, t, 0.45, 1200, 80, 0.4, 0.6); tone(a, o, t, 'sine', 90, 30, 0.4, 0.4); },
};

/** Recorded sounds (CC0, see ASSETS.md), picked by measured length and loudness. Several per name are rotated. gain scales them; cut ends the sound early. */
const SAMPLES: Partial<Record<SoundName, { files: string[]; gain: number; cut?: number; rate?: number; keepSynth?: boolean }>> = {
  jab: { files: ['hit09.flac', 'hit32.flac', 'hit25.flac'], gain: 0.7, cut: 0.28, rate: 1.1 },
  kick: { files: ['hit37.flac', 'hit19.flac', 'hit36.flac'], gain: 0.85, cut: 0.4 },
  throw: { files: ['hit21.flac', 'hit20.flac'], gain: 1, cut: 0.7 },
  slam: { files: ['hit22.flac'], gain: 1, cut: 0.9, rate: 0.85 },
  thud: { files: ['hit28.flac', 'hit27.flac'], gain: 0.8, cut: 0.3 },
  kill: { files: ['hit35.flac', 'hit24.flac'], gain: 0.7, cut: 0.5 },
  hurt: { files: ['hit36.flac'], gain: 0.7, cut: 0.35, rate: 0.9 },
  whoosh: { files: ['swish-13.wav', 'swish-12.wav'], gain: 0.5 },
  burnDash: { files: ['swish-9.wav'], gain: 0.7, rate: 0.85 },
  burnJump: { files: ['swish-7.wav'], gain: 0.6, rate: 1.2 },
  burnSlam: { files: ['swish-9.wav'], gain: 0.7, rate: 0.6 },
  burnPull: { files: ['swish-7.wav'], gain: 0.7, rate: 1.5 },
  knifeThrow: { files: ['swish-12.wav'], gain: 0.45, rate: 1.6, cut: 0.2 },
  whipHit: { files: ['hit25.flac'], gain: 0.6, cut: 0.2, rate: 1.4 },
  stab: { files: ['hit32.flac'], gain: 0.6, cut: 0.2, rate: 1.3 },
  boom: { files: ['hit22.flac'], gain: 1, cut: 0.9, rate: 0.6, keepSynth: true },
  charge: { files: ['swish-9.wav'], gain: 0.7, rate: 0.7, keepSynth: true },
};

export class Sfx {
  enabled = true;
  musicOn = true;
  private bufs: Record<string, AudioBuffer> = {};
  private rot: Record<string, number> = {};
  private music: AudioBufferSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private musicBuf: AudioBuffer | null = null;
  private loading = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private last: Partial<Record<SoundName, number>> = {};

  /** Call from a key press or click: browsers only start audio after a gesture. */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
    } catch { this.ctx = null; }
    void this.loadAll();
  }

  private async fetchBuf(file: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    try { const r = await fetch('audio/' + file); if (!r.ok) return null; return await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { return null; }
  }

  /** Loads the recorded sounds once after the first input; anything that fails to load keeps its synthesised version. */
  private async loadAll(): Promise<void> {
    if (this.loading || !this.ctx) return; this.loading = true;
    const files = new Set<string>(); for (const s of Object.values(SAMPLES)) for (const f of s!.files) files.add(f);
    await Promise.all([...files].map(async f => { const b = await this.fetchBuf(f); if (b) this.bufs[f] = b; }));
    this.musicBuf = await this.fetchBuf('music.wav');
    this.syncMusic();
  }

  setMusic(on: boolean): void { this.musicOn = on; this.syncMusic(); }

  /** Music starts at the first input (audio is unlocked then) and follows the setting. */
  syncMusic(): void {
    if (!this.ctx || !this.master) return;
    if (this.musicOn && this.musicBuf && !this.music) {
      const g = this.ctx.createGain(); g.gain.value = 0.22; g.connect(this.master);
      const s = this.ctx.createBufferSource(); s.buffer = this.musicBuf; s.loop = true; s.connect(g); s.start();
      this.music = s; this.musicGain = g;
    } else if (!this.musicOn && this.music) {
      try { this.music.stop(); } catch { /* already stopped */ }
      this.music.disconnect(); this.musicGain?.disconnect(); this.music = null; this.musicGain = null;
    }
  }

  private sample(name: SoundName, now: number, out: AudioNode): boolean {
    const d = SAMPLES[name]; if (!d || !this.ctx || !this.master) return false;
    const i = (this.rot[name] = ((this.rot[name] ?? -1) + 1) % d.files.length);
    const b = this.bufs[d.files[i]]; if (!b) return false;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = (d.rate ?? 1) * pitch;
    const g = this.ctx.createGain(); g.gain.value = d.gain;
    if (d.cut) { g.gain.setValueAtTime(d.gain, now + d.cut * 0.6); g.gain.linearRampToValueAtTime(0, now + d.cut); }
    s.connect(g); g.connect(out); s.start(now); if (d.cut) s.stop(now + d.cut + 0.02);
    return true;
  }

  /** Plays a sound. `gain` scales it, `delay` waits (seconds), `vary` is the random pitch spread (0.06 = up to 6% either way). */
  play(name: SoundName, opts: { gain?: number; delay?: number; vary?: number } = {}): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < 0.04) return;
    this.last[name] = now;
    const at = now + (opts.delay ?? 0);
    let out: AudioNode = this.master;
    if (opts.gain !== undefined && opts.gain !== 1) { const g = this.ctx.createGain(); g.gain.value = opts.gain; g.connect(this.master); out = g; }
    pitch = 1 + (Math.random() * 2 - 1) * (opts.vary ?? 0.05);
    // A sound that fails must never stop the game loop.
    try { if (!this.sample(name, at, out)) SOUNDS[name](this.ctx, at, out); } catch (e) { console.warn('sound failed:', name, e); }
    pitch = 1;
  }

  /** Two or more sounds at once (a hit with a low thump under it, a steal with its glint and the card chime when the move lands). */
  layer(names: [SoundName, { gain?: number; delay?: number; vary?: number }?][]): void { for (const [n, o] of names) this.play(n, o); }
}
