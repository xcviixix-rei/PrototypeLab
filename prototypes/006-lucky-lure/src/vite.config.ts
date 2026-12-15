import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';

/** Build only: the lab's thumbnail script, and ?v=<content hash> on our files so GitHub Pages never serves a mixed cache. */
const lab = (): Plugin => ({
  name: 'prototype-lab',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, ctx) {
      const h = createHash('sha256');
      for (const f of Object.values(ctx.bundle ?? {})) h.update(f.type === 'chunk' ? f.code : f.source);
      const v = h.digest('hex').slice(0, 8);
      return html
        .replace(/(\.\/assets\/game\.(?:js|css))"/g, `$1?v=${v}"`)
        .replace('</body>', '  <script src="../../assets/lab-capture.js"></script>\n</body>');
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
    outDir: '..', emptyOutDir: false,
    rollupOptions: { output: { entryFileNames: 'assets/game.js', chunkFileNames: 'assets/[name].js', assetFileNames: a => a.names?.[0]?.endsWith('.css') ? 'assets/game.css' : 'assets/[name][extname]' } },
  },
});
