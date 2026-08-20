import { defineConfig } from 'tsup'

// No `clean: true` here. tsup runs the two configs concurrently, so config 1's
// clean raced config 2's write and deleted dist/overlay.d.ts — exports."./overlay".types
// then pointed at a file that never shipped. The build script clears dist once, up front.
export default defineConfig([
  {
    entry: ['src/index.ts', 'src/vite.ts', 'src/next.ts', 'src/transform.ts'],
    format: ['esm', 'cjs'],
    // the Vue compiler is loaded from the user's project at runtime, never bundled
    external: ['vue/compiler-sfc', '@vue/compiler-sfc', '@vue/compiler-dom'],
    dts: true,
  },
  {
    // browser runtime — no node built-ins. cjs too: `require('waipoint/overlay')`
    // is what a dev-only guard reaches for, and without it Node/webpack throw
    // "Package path ./overlay is not exported", which kills the whole dev build.
    entry: ['src/overlay.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    platform: 'browser',
  },
])
