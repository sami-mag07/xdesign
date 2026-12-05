import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // relative paths: the built app runs at a server's root or in any sub-folder (see docs/HOSTING.md)
  base: './',
  build: {
    rolldownOptions: {
      input: { main: 'index.html', tv: 'tv.html' },
    },
  },
})
