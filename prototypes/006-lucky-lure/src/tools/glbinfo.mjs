// Prints a summary of each GLB: triangles, meshes, skins, animations, materials, textures, bounds.
import fs from 'node:fs';
for (const f of process.argv.slice(2)) {
  const b = fs.readFileSync(f);
  const len = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
  let tris = 0, min = [1e9,1e9,1e9], max = [-1e9,-1e9,-1e9];
  for (const m of j.meshes || []) for (const p of m.primitives) {
    const acc = p.indices != null ? j.accessors[p.indices] : j.accessors[p.attributes.POSITION];
    tris += Math.floor(acc.count / 3);
    const pa = j.accessors[p.attributes.POSITION];
    if (pa.min) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], pa.min[i]); max[i] = Math.max(max[i], pa.max[i]); }
  }
  const anims = (j.animations || []).map(a => a.name).join(',');
  const mats = (j.materials || []).map(m => m.name).slice(0, 8).join(',');
  console.log(`${f.split(/[\\/]/).pop()} | tris ${tris} | skins ${(j.skins||[]).length} | tex ${(j.images||[]).length} | mats ${(j.materials||[]).length}[${mats}] | size ${max.map((v,i)=>(v-min[i]).toFixed(2)).join('x')}\n   anims: ${anims}`);
}
