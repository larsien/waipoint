import { defineConfig } from 'tsup'

export default defineConfig([
  {
    entry: ['src/index.ts', 'src/vite.ts', 'src/next.ts', 'src/transform.ts'],
    format: ['esm', 'cjs'],
    // the Vue compiler is loaded from the user's project at runtime, never bundled
    external: ['vue/compiler-sfc', '@vue/compiler-sfc', '@vue/compiler-dom'],
    dts: true,
    clean: true,
  },
  {
    // browser runtime — esm only, no node built-ins
    entry: ['src/overlay.ts'],
    format: ['esm'],
    dts: true,
    platform: 'browser',
  },
])
