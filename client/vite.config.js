import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // In development the API runs separately, on port 4000.
  server: { proxy: { '/api': process.env.API_URL ?? 'http://localhost:4000' } },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
})
