import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Stop Vite from walking up the directory tree to look for a PostCSS
  // config (a stray d:\postcss.config.js was getting picked up). Tailwind
  // v4 + @tailwindcss/vite handles CSS without PostCSS.
  css: { postcss: { plugins: [] } },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8765',
        changeOrigin: true,
      },
    },
  },
})
