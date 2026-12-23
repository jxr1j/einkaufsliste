import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// Muss dem Repository-Namen entsprechen: https://<name>.github.io/einkaufsliste/
const base = '/einkaufsliste/';

export default defineConfig({
  base,
  build: { chunkSizeWarningLimit: 1100 }, // Firebase ist gross, wird aber vom Service Worker gecacht
  define: {
    __APP_VERSION__: JSON.stringify(`${pkg.version} · ${new Date().toISOString().slice(0, 10)}`),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      pwaAssets: { config: true, overrideManifestIcons: true },
      manifest: {
        id: base,
        name: 'Einkaufsliste',
        short_name: 'Einkauf',
        description: 'Die gemeinsame Einkaufsliste für die Familie.',
        lang: 'de-CH',
        theme_color: '#15803d',
        background_color: '#fafaf9',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
