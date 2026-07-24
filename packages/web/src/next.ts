import path from 'node:path'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import waypoint, { type WaypointOptions } from './index'

/** `instrumentation-client` is how a Turbopack app loads the overlay */
const INSTRUMENTATION = [
  'instrumentation-client.ts',
  'instrumentation-client.js',
  'src/instrumentation-client.ts',
  'src/instrumentation-client.js',
]

/** Next moved `experimental.turbo` to a top-level `turbopack` key in 15.3 */
function turbopackKey(root: string): 'turbopack' | 'experimental' {
  try {
    const req = createRequire(path.join(root, 'package.json'))
    const version: string = req('next/package.json').version
    const [major, minor] = version.split('.').map((n) => parseInt(n, 10))
    if (major > 15 || (major === 15 && minor >= 3)) return 'turbopack'
  } catch {
    // unknown version: assume a current Next
  }
  return 'experimental'
}

/**
 * Next.js wrapper. Dev only unless `force`. Covers both bundlers:
 * webpack through the plugin + client entry, Turbopack through a loader rule.
 */
export function withWaypoint(nextConfig: any = {}, options?: WaypointOptions) {
  const root = options?.root ?? process.cwd()
  const dev = process.env.NODE_ENV !== 'production'
  const rule = {
    loaders: [
      {
        loader: 'waipoint/turbopack-loader',
        options: { root, force: options?.force ?? false },
      },
    ],
  }
  const key = turbopackKey(root)
  const existing = key === 'turbopack' ? nextConfig.turbopack : nextConfig.experimental?.turbo
  const turbo = {
    ...existing,
    rules: { ...existing?.rules, '*.{jsx,tsx}': rule },
  }

  if ((dev || options?.force) && process.env.TURBOPACK && !hasInstrumentation(root)) {
    console.warn(
      '[waipoint] Turbopack has no client entry hook, so the overlay only loads through ' +
        'a "use client" module. Run `npx waipoint init` to add instrumentation-client.ts ' +
        'and it will load in every app.',
    )
  }

  return {
    ...nextConfig,
    ...(key === 'turbopack'
      ? { turbopack: turbo }
      : { experimental: { ...nextConfig.experimental, turbo } }),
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
              if (e && !e.includes('waipoint/overlay')) {
                entries[key] = ['waipoint/overlay', ...(Array.isArray(e) ? e : [e])]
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

function hasInstrumentation(root: string): boolean {
  return INSTRUMENTATION.some((f) => fs.existsSync(path.join(root, f)))
}

export type { WaypointOptions }
