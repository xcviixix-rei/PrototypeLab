// Seeded PRNG (sfc32). One stream per concern so rolls stay reproducible.

export class Rng {
  private a: number; private b: number; private c: number; private d: number;

  constructor(seed: number) {
    this.a = 0x9e3779b9; this.b = 0x243f6a88; this.c = 0xb7e15162; this.d = seed | 0;
    for (let i = 0; i < 15; i++) this.next();
  }

  next(): number {
    let { a, b, c, d } = this;
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    this.a = a; this.b = b; this.c = c; this.d = d;
    return (t >>> 0) / 4294967296;
  }

  range(min: number, max: number): number { return min + (max - min) * this.next(); }
  int(min: number, maxIncl: number): number { return Math.floor(this.range(min, maxIncl + 1)); }
  chance(p: number): boolean { return this.next() < p; }

  normal(): number {
    let u = 0, v = 0;
    while (u === 0) u = this.next();
    while (v === 0) v = this.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  weighted(weights: number[]): number {
    let total = 0;
    for (const w of weights) total += w;
    let r = this.next() * total;
    for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; }
    return weights.length - 1;
  }

  pick<T>(arr: T[]): T { return arr[Math.floor(this.next() * arr.length)]; }

  state(): number[] { return [this.a, this.b, this.c, this.d]; }
  restore(s: number[]): void { [this.a, this.b, this.c, this.d] = s; }
}
