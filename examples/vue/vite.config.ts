import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import waypoint from 'waipoint/vite'

export default defineConfig({
  // waypoint() reads the SFC before plugin-vue compiles it away
  plugins: [waypoint(), vue()],
})
