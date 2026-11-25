import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // In Docker on Windows file changes only arrive by polling (set in docker-compose.yml)
    watch: process.env.VITE_POLL ? { usePolling: true, interval: 300 } : undefined,
  },
})
