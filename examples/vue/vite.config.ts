import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import waipoint from 'waipoint/vite'

export default defineConfig({
  // waipoint() reads the SFC before plugin-vue compiles it away
  plugins: [waipoint(), vue()],
})
