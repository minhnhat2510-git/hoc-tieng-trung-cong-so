import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/hoc-tieng-trung-cong-so/',
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: '中文 Công sở – Ôn tiếng Trung',
        short_name: '中文 Công sở',
        description: 'Ôn từ vựng, mẫu câu tiếng Trung công sở',
        lang: 'vi',
        display: 'standalone',
        background_color: '#f6f3ee',
        theme_color: '#c8322b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // injectRegister: false nên plugin không tự bật hai mục này; thiếu chúng thì bản mới nằm chờ đến khi đóng hẳn app
      workbox: { skipWaiting: true, clientsClaim: true, globPatterns: ['**/*.{js,css,html,svg,png,json,mp3}'], maximumFileSizeToCacheInBytes: 3 * 1024 * 1024 },
    }),
  ],
})
