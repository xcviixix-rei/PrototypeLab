// One-off: converts the stereo 44.1 kHz music loop to mono 22.05 kHz 16-bit WAV (exact 2:1 averaging, so the loop length is preserved).
// Usage: node tools/convert-music.mjs <in.wav> <out.wav>
import { readFileSync, writeFileSync } from 'node:fs';
const [inp, out] = process.argv.slice(2);
const b = readFileSync(inp);
let p = 12, ch = 2, rate = 44100, data = null;
while (p < b.length - 8) {
  const id = b.toString('ascii', p, p + 4), n = b.readUInt32LE(p + 4);
  if (id === 'fmt ') { ch = b.readUInt16LE(p + 10); rate = b.readUInt32LE(p + 12); }
  if (id === 'data') { data = b.subarray(p + 8, p + 8 + n); break; }
  p += 8 + n + (n & 1);
}
const frames = data.length / (2 * ch), step = Math.round(rate / 22050), outN = Math.floor(frames / step);
const o = Buffer.alloc(44 + outN * 2);
o.write('RIFF', 0); o.writeUInt32LE(36 + outN * 2, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(1, 22);
o.writeUInt32LE(22050, 24); o.writeUInt32LE(44100, 28); o.writeUInt16LE(2, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(outN * 2, 40);
for (let i = 0; i < outN; i++) {
  let s = 0;
  for (let k = 0; k < step; k++) for (let c = 0; c < ch; c++) s += data.readInt16LE(((i * step + k) * ch + c) * 2);
  o.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s / (step * ch)))), 44 + i * 2);
}
writeFileSync(out, o);
console.log(`${frames / rate}s -> ${outN / 22050}s, ${o.length} bytes`);
