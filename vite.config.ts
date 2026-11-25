/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  // React plus CodeMirror's SQL support is ~200 kB gzipped; that is the floor
  // for a real code editor, so the default 500 kB (minified) warning is raised.
  build: { chunkSizeWarningLimit: 700 },
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
  },
})
