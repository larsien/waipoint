# Changelog

## 1.0.0

**Breaking — every exported identifier now spells the package name.**

| 0.3.x | 1.0.0 |
| --- | --- |
| `waypoint()` | `waipoint()` |
| `withWaypoint(config)` | `withWaipoint(config)` |
| `WaypointOptions` | `WaipointOptions` |

Import paths (`waipoint/vite`, `waipoint/next`) and the `data-wp` attribute are
unchanged, so a Vite user's whole migration is the import line and the call:

```diff
-import waypoint from 'waipoint/vite'
-export default defineConfig({ plugins: [waypoint(), react()] })
+import waipoint from 'waipoint/vite'
+export default defineConfig({ plugins: [waipoint(), react()] })
```

`waipoint/vite` exports the plugin as a default, and a default import is named by
whoever imports it — that line above compiles either way. The rename only breaks
you if you reached for a *named* export: `import { waypoint } from 'waipoint'`,
`withWaypoint`, or the `WaypointOptions` type.

The injected globals moved too: `__WAYPOINT__` → `__WAIPOINT__` and
`__WAYPOINT_OPTS__` → `__WAIPOINT_OPTS__`. Nothing supported reads those
directly — they are the transform-to-overlay handshake — but a build that mixes
a 0.3.x overlay with a 1.0.0 transform will not find them. Reinstall rather than
patch.

Flutter (`waipoint` on pub.dev) and Compose (`dev.waipoint:waipoint-android`)
ship at 1.0.0 in the same release, with the same rename applied.

## 0.3.3

- README on the npm page brought in line with what actually shipped.

## 0.3.2

- Vue SFC support: the transform reads the template before `plugin-vue`
  compiles it away.
- Turbopack support for Next.js, alongside the existing webpack path.
- The corner ribbon reads `wAIpoint`, and a concealed ribbon can be found
  again instead of staying hidden forever.

## 0.2.0

- Renamed from `waypoint-ui` to `waipoint`.
- Instant-copy model: hovering outlines the element and **C** copies it; pressing
  **C** again without moving cycles through the elements stacked underneath.
- `copyKey` option for rebinding that key.
- Corner ribbon toggles detection on click and conceals on right-click.
- Overlay injection fixed for SSR frameworks such as TanStack Start.
