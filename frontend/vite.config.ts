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
    proxy: {
      // Forward API calls to the local Wrangler dev server.
      '/api': 'http://localhost:8787',
    },
  },
})
