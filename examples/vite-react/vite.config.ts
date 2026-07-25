import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import waipoint from 'waipoint/vite'

export default defineConfig({
  // waipoint() must come before react() — both are `enforce: 'pre'` and
  // react's refresh preamble would shift line numbers if it ran first
  plugins: [waipoint(), react()],
})
