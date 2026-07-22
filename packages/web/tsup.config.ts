import { defineConfig } from 'tsup'

export default defineConfig([
  {
    entry: ['src/index.ts', 'src/vite.ts', 'src/next.ts'],
    format: ['esm', 'cjs'],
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
