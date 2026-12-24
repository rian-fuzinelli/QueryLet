/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig, type Connect, type Plugin } from 'vite'

/** Serves the shared-query page for /s/{token}, in dev and in `vite preview` (hosting needs the same rewrite). */
function shareRouteRewrite(): Plugin {
  const rewrite: Connect.NextHandleFunction = (req, _res, next) => {
    if (req.url && /^\/s\/[^/?]+/.test(req.url) && !req.url.startsWith('/s/index.html')) req.url = '/s/index.html'
    next()
  }
  return {
    name: 'share-route-rewrite',
    configureServer: (server) => void server.middlewares.use(rewrite),
    configurePreviewServer: (server) => void server.middlewares.use(rewrite),
  }
}

export default defineConfig({
  // Relative asset paths, so the build works at a domain root or in a sub-folder (GitHub Pages).
  base: './',
  plugins: [react(), tailwindcss(), shareRouteRewrite()],
  worker: { format: 'es' },
  // React plus CodeMirror's SQL support is ~200 kB gzipped; that is the floor
  // for a real code editor, so the default 500 kB (minified) warning is raised.
  build: {
    chunkSizeWarningLimit: 700,
    // Two pages: the project page at / and the formatter at /app/.
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        app: resolve(import.meta.dirname, 'app/index.html'),
        share: resolve(import.meta.dirname, 's/index.html'),
      },
    },
  },
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
  },
})
