import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// In development the browser talks only to this dev server (same origin), which
// forwards /api to the Express API and /collab to the Hocuspocus WebSocket server.
// Same origin means the httpOnly refresh cookie "just works" and no CORS is needed.
export default defineConfig({
  // vitest bundles its own copy of Vite's types, hence the cast
  plugins: [react() as any],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: false },
      '/collab': { target: 'ws://localhost:1234', ws: true, rewrite: (p) => p.replace(/^\/collab/, '') },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    css: false,
  },
})
