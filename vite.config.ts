import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: { entries: ['index.html'] },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[/\\](react|react-dom|scheduler)[/\\]/, priority: 20 },
            { name: 'vendor-motion', test: /node_modules[/\\](framer-motion|motion-dom|motion-utils)[/\\]/, priority: 15 },
            { name: 'vendor-i18n', test: /node_modules[/\\](i18next|react-i18next)[/\\]/, priority: 10 },
          ],
        },
      },
    },
  },
  server: {
    proxy: { '/api/ai': 'http://127.0.0.1:8787', '/api/automation': 'http://127.0.0.1:8787', '/api/knowledge': 'http://127.0.0.1:8787', '/api/monitoring': 'http://127.0.0.1:8787' },
    watch: {
      ignored: ['**/test-results/**', '**/playwright-report/**', '**/.npm-cache/**', '**/.vite-*.log'],
    },
  },
})
