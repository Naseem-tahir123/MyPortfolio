import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Backend the dev server proxies /api to. 127.0.0.1 rather than "localhost" so Node
// does not try ::1 first on Windows while uvicorn listens on IPv4 only.
const API_PROXY_TARGET = process.env.API_PROXY_TARGET || 'http://127.0.0.1:8000'

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 3000,
    // Admin auth uses SameSite=Strict httpOnly cookies, so the admin UI must call the
    // API on its own origin. In dev, /api/* is forwarded to the backend unchanged
    // (e.g. /api/v1/auth/me). Production uses the /api rewrite from spec 15.
    proxy: {
      '/api': {
        target: API_PROXY_TARGET,
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    rollupOptions: {
      output: {
        // Long-lived vendor chunks cache across deploys; app code changes more often.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          if (/node_modules\/(react-router|react-router-dom)\//.test(id)) return 'router'
          if (/node_modules\/(lucide-react|react-icons)\//.test(id)) return 'icons'
          if (/node_modules\/axios\//.test(id)) return 'axios'
          return undefined
        },
      },
    },
  },
})
