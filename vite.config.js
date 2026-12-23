import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  plugins: [
    react(), tailwindcss(),
    VitePWA({
      strategies: 'injectManifest', srcDir: 'src', filename: 'sw.js', registerType: 'prompt', injectRegister: false,
      // The screenshot reader is 4 MB and rarely used, so it is fetched only when needed.
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['**/tesseract-core*', '**/worker.min*'] },
      manifest: {
        name: 'My Life Organizer', short_name: 'Organizer', description: 'Your day, career, home and money in one private place.',
        id: '/', start_url: '/', scope: '/', display: 'standalone', background_color: '#f6f7f3', theme_color: '#f6f7f3',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [{ name: 'Smart upload', url: '/upload' }, { name: 'Planner', url: '/planner' }],
      },
    }),
  ],
  // The browser only talks to this address, so the session cookie is same-origin even when the API is on another site.
  server: {
    port: 5173, strictPort: true,
    proxy: { '/api': { target: loadEnv(mode, import.meta.dirname, 'VITE_').VITE_API_URL || 'http://localhost:4000', changeOrigin: true } },
  },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.js', include: ['src/**/*.test.{js,jsx}'], pool: 'vmThreads', maxWorkers: 2, testTimeout: 15_000 },
}));
