---
name: waypoint-ui
description: Use when the user pastes a waypoint reference like `Name @ path/file.tsx:123` (component @ file:line) — open the source directly without searching. Also use to set up Waypoint in a project.
---

# Waypoint

A waypoint reference is `Name @ path:line`, copied from a running app by pointing
at a UI element. It replaces screenshots, DOM dumps, and positional descriptions.

## When you receive `Name @ path:line`

1. Do NOT grep, glob, or search. Read the file directly at that line:
   `Read(path, offset: line - 15, limit: 40)`.
2. The path is project-root-relative (web) or `lib/`-relative (Flutter — if the
   path doesn't resolve, try prepending `lib/`).
3. If the path is a bare filename with no directories (Jetpack Compose, e.g.
   `LoginScreen.kt:42`): run exactly one `Glob **/LoginScreen.kt`, then Read.
4. The line points at the element itself; `Name` is the enclosing component —
   use it to disambiguate if the file has shifted since the app was built.

## New components during vibe coding

Nothing to register. Waypoint injects references at build time — any component
you create is automatically addressable on the next dev-server refresh.

## Setup ("add waypoint", "waypoint 설정")

Fastest: `npx waypoint-ui init` (auto-detects the project type).

Manual:
- **Vite**: `pnpm add -D waypoint-ui`, then in `vite.config.ts` add `waypoint()`
  **before** `react()` in the plugins array (both run in the pre phase; wrong
  order shifts line numbers): `plugins: [waypoint(), react()]` with
  `import waypoint from 'waypoint-ui/vite'`.
- **Next.js**: `pnpm add -D waypoint-ui`, wrap the config:
  `export default withWaypoint(nextConfig)` with
  `import { withWaypoint } from 'waypoint-ui/next'`. Dev must use webpack, not
  Turbopack.
- **Svelte + Vite**: same as Vite; no extra config — Svelte dev mode already
  attaches source locations.
- **Flutter**: `flutter pub add waypoint_flutter`, then wrap the app root:
  `runApp(WaypointOverlay(child: MyApp()))`. Debug builds only; release builds
  return the child untouched.
- **Android Compose**: in gradle:
  `debugImplementation("io.github.waypoint-ui:waypoint-android:<ver>")` and
  `releaseImplementation("io.github.waypoint-ui:waypoint-android-noop:<ver>")`,
  then wrap the root composable: `setContent { Waypoint { App() } }`.

Waypoint is dev/debug-only by default. Never enable `force` in production
unless the user explicitly asks; paths are always project-relative.
