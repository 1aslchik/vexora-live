import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const disableHmr = process.env.DISABLE_HMR === 'true';
  const isProd = process.env.NODE_ENV === 'production';

  return {
    build: {
      cssMinify: false,
    },
    plugins: [
      react({
        refreshExclude: disableHmr ? new Array(/.*/) : undefined,
      }),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        manifestFilename: 'manifest.json',
        includeAssets: new Array(
          'favicon.svg',
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png'
        ),
        manifest: {
          id: '/',
          name: 'Vexora — Huquqiy va Kiber-Himoya',
          short_name: 'Vexora',
          description:
            'O‘zbekiston qonunchiligi asosida huquqiy tahlil, kiber-himoya radari, shartnoma tekshiruvi va rasmiy ariza konstruktori.',
          theme_color: '#0B1120',
          background_color: '#0B1120',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          lang: 'uz',
          icons: new Array(
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            }
          ),
        },
        workbox: {
          globPatterns: new Array('**/*.{js,css,html,ico,png,svg,woff,woff2}'),
          navigateFallback: isProd ? '/index.html' : null,
          navigateFallbackDenylist: new Array(/^\/api\//),
          runtimeCaching: new Array(
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: new Array(0, 200),
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: new Array(0, 200),
                },
              },
            }
          ),
        },
        devOptions: {
          enabled: true,
          type: 'module',
          suppressWarnings: true,
        },
      }),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
