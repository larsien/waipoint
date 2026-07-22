import waypoint, { type WaypointOptions } from './index'

/**
 * Vite plugin. Usage: `plugins: [waypoint(), react()]` — dev server only unless `force`.
 * IMPORTANT: list waypoint() BEFORE react() — both run in the `pre` phase and
 * line numbers are read from the source waypoint receives.
 */
export default function waypointPlugin(options?: WaypointOptions) {
  return waypoint.vite(options)
}
export type { WaypointOptions }
