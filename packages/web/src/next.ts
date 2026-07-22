import waypoint, { type WaypointOptions } from './index'

/**
 * Next.js (webpack) wrapper. Dev only unless `force`.
 * Applied to server and client compilations so SSR HTML matches hydration.
 * Turbopack is not supported yet — run `next dev --webpack` (see README).
 */
export function withWaypoint(nextConfig: any = {}, options?: WaypointOptions) {
  return {
    ...nextConfig,
    webpack(config: any, ctx: any) {
      if (ctx.dev || options?.force) {
        config.plugins.push(waypoint.webpack(options))
        // server components never ship to the client bundle, so the per-module
        // overlay import can't reach the browser — inject it into the client entry
        if (!ctx.isServer) {
          const origEntry = config.entry
          config.entry = async () => {
            const entries = typeof origEntry === 'function' ? await origEntry() : origEntry
            for (const key of ['main-app', 'main']) {
              const e = entries[key]
              if (e && !e.includes('waypoint-ui/overlay')) {
                entries[key] = ['waypoint-ui/overlay', ...(Array.isArray(e) ? e : [e])]
              }
            }
            return entries
          }
        }
      }
      return typeof nextConfig.webpack === 'function' ? nextConfig.webpack(config, ctx) : config
    },
  }
}
export type { WaypointOptions }
