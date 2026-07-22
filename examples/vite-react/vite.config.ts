import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import waypoint from 'waypoint-ui/vite'

export default defineConfig({
  // waypoint() must come before react() — both are `enforce: 'pre'` and
  // react's refresh preamble would shift line numbers if it ran first
  plugins: [waypoint(), react()],
})
