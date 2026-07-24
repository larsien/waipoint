import { createUnplugin, type UnpluginFactory } from 'unplugin'
import { transformCode } from './transform'

export interface WaypointOptions {
  /** project root used to relativize paths (default: process.cwd()) */
  root?: string
  /**
   * Allow waypoint in production builds. Default false — dev/serve only.
   * Paths stay project-relative either way; absolute paths are never emitted.
   */
  force?: boolean
  /**
   * Key that copies while the bubble is shown. Default 'c'.
   * Single character ('x') or a KeyboardEvent.code ('F9').
   */
  copyKey?: string
  /** copy immediately on hover-commit while Alt is held (default off) */
  altCopy?: boolean
}

let warnedOrder = false

export const factory: UnpluginFactory<WaypointOptions | undefined> = (options = {}) => {
  const root = options.root ?? process.cwd()
  const force = options.force ?? false
  return {
    name: 'waypoint-ui',
    enforce: 'pre' as const,
    transformInclude(id: string) {
      return /\.[jt]sx($|\?)/.test(id) && !id.includes('node_modules')
    },
    async transform(code: string, id: string) {
      if (!force && process.env.NODE_ENV === 'production') return null
      if (!warnedOrder && /\$RefreshReg\$|jsxDEV\(/.test(code)) {
        warnedOrder = true
        console.warn(
          '[waypoint-ui] another JSX plugin ran first — line numbers will be wrong. ' +
            'Put waypoint() BEFORE react() in your vite plugins array.',
        )
      }
      const result = await transformCode(code, id, root)
      if (!result) return null
      return {
        // appended (not prepended) so babel's sourcemap line numbers stay valid;
        // ESM imports are hoisted, and the overlay module self-guards + dedupes
        code: `${result.code}\nimport "waypoint-ui/overlay";`,
        map: result.map,
      }
    },
    vite: {
      ...(force ? {} : { apply: 'serve' as const }),
      // guarantees the overlay loads even when no JSX file is transformed (e.g. Svelte apps)
      transformIndexHtml() {
        const overlayOpts: Record<string, unknown> = {}
        if (options.copyKey !== undefined) overlayOpts.copyKey = options.copyKey
        if (options.altCopy !== undefined) overlayOpts.altCopy = options.altCopy
        const optsSnippet = Object.keys(overlayOpts).length
          ? `window.__WAYPOINT_OPTS__=Object.assign(window.__WAYPOINT_OPTS__||{},${JSON.stringify(overlayOpts)});`
          : ''
        return [
          {
            tag: 'script',
            attrs: { type: 'module' },
            // /@id/ form so the browser can resolve it even when the HTML is
            // SSR-generated and bypasses Vite's bare-import rewriting
            // (TanStack Start, SvelteKit, etc.)
            children: `${optsSnippet}import "/@id/waypoint-ui/overlay"`,
            injectTo: 'body' as const,
          },
        ]
      },
    },
  }
}

export const waypoint = /* #__PURE__ */ createUnplugin(factory)
export default waypoint
