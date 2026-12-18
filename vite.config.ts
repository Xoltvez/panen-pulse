import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['images/logos/logo-p-daun-minimalis.png'],
      manifest: {
        name: 'PANENPULSE | Grow Smarter. Harvest Better.',
        short_name: 'PANENPULSE',
        description:
          'Platform kecerdasan tanaman tomat berbasis AI ONNX on-device dan pemantauan risiko cuaca untuk petani Indonesia.',
        theme_color: '#174C38',
        background_color: '#F3F4F1',
        display: 'standalone',
        lang: 'id',
        icons: [
          {
            src: '/images/logos/logo-p-daun-minimalis.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,png,jpg,svg,webp,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /\/models\/.*\.(onnx|json)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'panenpulse-onnx-models',
              expiration: {
                maxEntries: 4,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    conditions: [
      'onnxruntime-web-use-extern-wasm',
      'import',
      'module',
      'browser',
      'default',
    ],
  },
  optimizeDeps: {
    exclude: ['onnxruntime-web'],
  },
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          gsap: ['gsap'],
          motion: ['framer-motion'],
          charts: ['recharts'],
          supabase: ['@supabase/supabase-js'],
          three: ['three'],
        },
      },
    },
  },
});
