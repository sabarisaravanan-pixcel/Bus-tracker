import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { demoFleet } from './scripts/devFleet.ts'

export default defineConfig(({ mode, isSsrBuild }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'api' ? [] : [demoFleet()])],
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.kg/**', '**/*.sqlite*', '**/*.db'],
    },
    proxy: mode === 'api' ? { '/api': 'http://127.0.0.1:8000' } : undefined,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 650,
    copyPublicDir: !isSsrBuild,
    rollupOptions: isSsrBuild
      ? { output: { entryFileNames: 'index.js', inlineDynamicImports: true } }
      : undefined,
  },
}))
