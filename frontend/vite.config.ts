import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [vue(), tailwindcss()],
  server: {
    // Listen on all interfaces so the app can be opened from a phone on the LAN.
    host: true,
    proxy: {
      // Forward API calls to the local Wrangler dev server.
      // Override with KORA_API_ORIGIN if wrangler picks a different port.
      '/api': process.env.KORA_API_ORIGIN ?? 'http://localhost:8787',
    },
  },
})
