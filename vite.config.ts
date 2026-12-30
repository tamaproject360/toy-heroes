import { defineConfig } from 'vite'
import { realpathSync } from 'node:fs'

export default defineConfig({
  base: './',
  server: {
    fs: { allow: [process.cwd(), realpathSync('node_modules'), realpathSync('public')] },
    watch: { ignored: ['**/art/**', '**/output/**', '**/qa/**'] },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2800,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('rapier3d-compat')) return 'physics'
          if (id.includes('/three/')) return 'engine'
        },
      },
    },
  },
})
