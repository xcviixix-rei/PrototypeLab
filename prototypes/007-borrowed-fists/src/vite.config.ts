import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Build only: adds the lab's shared stylesheet and thumbnail script to the page, and ?v=<content hash> on
 * our files so GitHub Pages never serves a mixed cache.
 */
const lab = (): Plugin => ({
  name: 'prototype-lab',
  apply: 'build',
  writeBundle: {
    order: 'post',
    handler(opts, bundle) {
      const dir = opts.dir!, files = Object.values(bundle), h = createHash('sha256');
      for (const f of files) h.update(f.type === 'chunk' ? f.code : f.source);
      const v = h.digest('hex').slice(0, 8);
      for (const f of files) {
        if (f.type === 'asset' && f.fileName.endsWith('.html')) {
          writeFileSync(join(dir, f.fileName), String(f.source)
            .replace(/(\.\/assets\/game\.(?:js|css))"/g, `$1?v=${v}"`)
            .replace('</title>', '</title>\n  <link rel="stylesheet" href="../../assets/lab.css">')
            .replace('</body>', '  <script src="../../assets/lab-capture.js"></script>\n</body>'));
        }
      }
    },
  },
});

// The built page goes one folder up (prototypes/007-borrowed-fists/) and is committed: GitHub Pages runs no build.
export default defineConfig({
  base: './',
  plugins: [lab()],
  server: { port: 5177, strictPort: true },
  build: {
    target: 'es2022',
    outDir: '..', emptyOutDir: false, modulePreload: false,
    rollupOptions: { output: { entryFileNames: 'assets/game.js', chunkFileNames: 'assets/[name].js',
      assetFileNames: a => (a.names?.[0]?.endsWith('.css') ? 'assets/game.css' : 'assets/[name][extname]') } },
  },
});
