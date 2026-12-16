import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Build only: the lab's thumbnail script, and ?v=<content hash> on our files so GitHub Pages never serves a
 * mixed cache. The 3D chunk and game.js import each other, so those imports carry the same ?v: without it
 * the chunk would load a second copy of the game.
 */
const lab = (): Plugin => ({
  name: 'prototype-lab',
  apply: 'build',
  writeBundle: {
    order: 'post',
    handler(opts, bundle) {
      const dir = opts.dir!, files = Object.values(bundle), h = createHash('sha256');
      for (const f of files) h.update(f.type === 'chunk' ? f.code : f.source);
      const v = h.digest('hex').slice(0, 8), js = files.filter(f => f.type === 'chunk').map(f => f.fileName.split('/').pop()!);
      for (const f of files) {
        const path = join(dir, f.fileName);
        if (f.type === 'chunk') {
          let code = f.code;
          for (const n of js) code = code.replaceAll(`./${n}`, `./${n}?v=${v}`);
          writeFileSync(path, code);
        } else if (f.fileName.endsWith('.html')) {
          writeFileSync(path, String(f.source)
            .replace(/(\.\/assets\/game\.(?:js|css))"/g, `$1?v=${v}"`)
            .replace('</body>', '  <script src="../../assets/lab-capture.js"></script>\n</body>'));
        }
      }
    },
  },
});

// The built page goes one folder up (prototypes/006-lucky-lure/) and is committed: GitHub Pages runs no build.
export default defineConfig({
  base: './',
  plugins: [lab()],
  server: { port: 5176, strictPort: true },
  build: {
    target: 'es2022', chunkSizeWarningLimit: 1500,
    outDir: '..', emptyOutDir: false, modulePreload: false,
    rollupOptions: { output: { entryFileNames: 'assets/game.js', postBanner: c => (c.fileName.endsWith('world3d.js') ? '/*! Contains three.js, Copyright 2010-2026 three.js authors, MIT License, https://github.com/mrdoob/three.js/blob/dev/LICENSE */' : ''),
        chunkFileNames: 'assets/world3d.js', assetFileNames: a => a.names?.[0]?.endsWith('.css') ? 'assets/game.css' : 'assets/[name][extname]' } },
  },
});
