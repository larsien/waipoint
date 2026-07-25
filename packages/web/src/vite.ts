import waipoint, { type WaipointOptions } from './index'

/**
 * Vite plugin. Usage: `plugins: [waipoint(), react()]` — dev server only unless `force`.
 * IMPORTANT: list waipoint() BEFORE react() — both run in the `pre` phase and
 * line numbers are read from the source waipoint receives.
 */
export default function waipointPlugin(options?: WaipointOptions) {
  return waipoint.vite(options)
}
export type { WaipointOptions }
