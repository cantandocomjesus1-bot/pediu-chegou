import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// Sem vite-plugin-pwa: o build fica igual ao `npm run dev` (SPA puro, sem service worker).
export default defineConfig(() => ({
  plugins: [react()],
  envDir: '.',
}))
