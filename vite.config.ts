import { execSync } from 'node:child_process'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Shown in the web app's About section: the day and id of the commit it was built from.
try {
  process.env.VITE_WEB_VERSION = execSync('git log -1 --format="%cs (%h)"', { encoding: 'utf8' }).trim()
} catch {
  // Built without git: the day it was built.
  process.env.VITE_WEB_VERSION = new Date().toISOString().slice(0, 10)
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icon192_rounded.png', 'icon512_rounded.png', 'click-sound.mp3'],
      manifest: {
        name: 'Hifz Helper',
        short_name: 'Hifz Helper',
        description: 'Quran Hifz Helper App',
        theme_color: '#EDEDF4',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          {
            src: 'icon192_rounded.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'icon512_rounded.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'icon192_maskable.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'icon512_maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        // Bundled fonts (Amiri, Roboto) are woff2 assets: precache them so the
        // installed app keeps its type offline. Workbox only takes js, css and html by default.
        globPatterns: ['**/*.{js,css,html,woff2}'],
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/everyayah.com\/.*$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio-cache',
              rangeRequests: true,
              cacheableResponse: {
                statuses: [0, 200, 206]
              },
              expiration: {
                maxAgeSeconds: 365 * 24 * 60 * 60, // 1 Year
              },
            },
          },
          {
            urlPattern: /\/quran-text\/(?:[a-z0-9]+\/)*\d+\.json$/,
            // Shown from the cache at once, and fetched again behind it: a
            // correction to the text must reach readers who already have it.
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'quran-text-cache',
              expiration: {
                maxAgeSeconds: 365 * 24 * 60 * 60, // 1 Year
              },
            },
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'image-cache',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 30 * 24 * 60 * 60, // 30 Days
              },
            },
          },
          {
            urlPattern: /\.(?:js|css)$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'asset-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
            },
          },
        ],
      },
    }),
  ],
})
