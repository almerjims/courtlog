import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Injects every built dist/ asset URL into dist/sw.js using relative paths (works on root & GitHub Pages subpath). */
function pwaPrecache(): Plugin {
  return {
    name: 'courtlog-pwa-precache',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const urls = new Set<string>(['./', './index.html']);
      const walk = (dir: string, prefix = '.') => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const rel = `${prefix}/${entry.name}`;
          // Skip icons/ directory from all-or-nothing precache so flaky mobile connections
          // never abort offline SW install; icons cache on demand via fetch handler.
          if (entry.isDirectory()) {
            if (rel !== './icons') walk(path.join(dir, entry.name), rel);
          } else if (entry.name !== 'sw.js') {
            urls.add(rel);
          }
        }
      };
      walk(distDir);

      const sw = fs.readFileSync(swPath, 'utf8');
      const buildStamp = `courtlog-offline-${Date.now().toString(36)}`;
      const patched = sw
        .replace(/\/\*__CACHE_NAME__\*\/\s*'[^']*'/, `'${buildStamp}'`)
        .replace(
          /\/\*__PRECACHE_URLS__\*\/\s*\[[\s\S]*?\];/,
          `${JSON.stringify(Array.from(urls), null, 2)};`,
        );
      fs.writeFileSync(swPath, patched, 'utf8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), pwaPrecache()],
});
