# wAIpoint

> **Your tokens are precious. Point, don't describe.**

*Package id: `waipoint` (npm) — brand styled **wAIpoint**.*

Point at a UI element in your running app. Get `Name @ file:line` on your
clipboard. Paste it to your AI coding agent. Done — no screenshots, no DOM
dumps, no "the button on the left below the header".

```
hover + press C  →  ┌────────────────────────────────────────────────┐
                    │ PricingCard @ src/components/PricingCard.tsx:6 │  ✓ Copied
                    └────────────────────────────────────────────────┘
paste to AI      →  agent opens the exact file at the exact line. One tool call.
```

Other inspectors copy context. wAIpoint replaces it with a reference.

- **Zero code changes** — references are injected at build time (dev only)
- **Debug/dev builds only** by default; release builds are untouched (opt-in `force` exists, paths are always project-relative)
- **Made for vibe coders** — ships a Claude Code skill so your agent knows to open the reference directly instead of searching

## Quick start

```bash
npx waipoint init   # detects your project, installs, adds the Claude Code skill
```

Or manually:

### Vite + React (or any JSX)

```bash
pnpm add -D waipoint
```

```ts
// vite.config.ts — waypoint() must come BEFORE react()
import waypoint from 'waipoint/vite'
export default defineConfig({
  plugins: [waypoint(), react()],
})
```

### Next.js (webpack)

```js
// next.config.mjs
import { withWaypoint } from 'waipoint/next'
export default withWaypoint(nextConfig)
```

Turbopack is not supported yet — dev with webpack.

### Svelte + Vite

Same as Vite above. No transform needed — Svelte dev mode already records
source locations; the overlay picks them up automatically.

### Flutter

Not on pub.dev yet — use a path/git dependency:

```yaml
# pubspec.yaml
dependencies:
  waipoint_flutter:
    path: ../waypoint/packages/flutter   # or a git dependency
```

```dart
runApp(WaypointOverlay(child: MyApp()));  // debug builds only; no-op in release
```

Long-press any widget for 500ms — the reference is copied instantly and a
"✓ Copied" bubble confirms it.

### Android (Jetpack Compose)

Not on Maven Central yet — build from `packages/android` (includes a no-op
artifact for release builds):

```kotlin
// build.gradle.kts
debugImplementation(project(":waipoint-android"))
releaseImplementation(project(":waipoint-android-noop"))
```

```kotlin
setContent { Waypoint { App() } }
```

## Usage

### Web (desktop)

| Input | Action |
|---|---|
| Hover an element | outline appears instantly |
| **C** while hovering | copies `Name @ file:line` + shows "✓ Copied" |
| **C** again (without moving) | copies the next overlapping widget under the cursor |
| Move the mouse | dismisses the bubble |
| ↑/↓ while hovering | select parent / child element (shows a preview) |
| Esc | dismiss |
| Ctrl/Cmd+Shift+W or click the corner ribbon | toggle waypoint on/off |
| Right-click the corner ribbon | hide/show the ribbon (hidden = invisible but still clickable; remembered per site) |

The copy key is configurable: `waypoint({ copyKey: 'x' })` (single character or
a `KeyboardEvent.code` like `'F9'`). Typing in inputs is never hijacked, and
Cmd/Ctrl+C stays native.

### Web (touch)

Long-press 500ms → bubble appears → tap the bubble to copy.

### Flutter

Input-driven, not platform-driven — one wrap adapts to how you interact:

- **Mouse (desktop / Flutter Web on a computer)**: hover outlines the widget;
  press **C** to copy, **C** again to cycle overlapping widgets. Cmd/Ctrl+Shift+W
  toggles.
- **Touch (mobile / Flutter Web on a phone)**: long-press 500ms copies
  immediately; double-tap the top-right corner (DEBUG banner) to toggle.

Copying observes pointer/keyboard events without consuming them — your app's own
gestures and shortcuts keep working (debug-only tradeoff).

### Compose

Long-press 500ms → copied immediately, "✓ Copied" bubble fades on its own;
double-tap the top-right corner to toggle.

## How it works

| Platform | Mechanism |
|---|---|
| React / JSX | build-time babel transform adds `data-wp="Name@file:line"` to host elements (React 19 removed `_debugSource`; build-time injection is the only version-proof path) |
| Svelte | reads `__svelte_meta.loc` that Svelte dev mode already attaches |
| Flutter | `--track-widget-creation` (debug default) + `WidgetInspectorService` creation locations |
| Compose | compiler `SourceInformation` (debug default) read via `ui-tooling-data` at long-press time |

## Why references beat context

Illustrative targeting cost per "change this element" request (pre-benchmark
hypotheses — the benchmark in `benchmark/` measures real numbers with
`claude -p`; we report UI-targeting savings only, not total coding tokens):

| Method | Targeting input | Agent work before first edit |
|---|---:|---|
| Natural-language description | 20–100 tokens | several grep/read rounds, retries |
| Screenshot + description | image + 20–100 tokens | visual inference, then search |
| DOM / widget-tree dump | 200–2,000+ tokens | parse, then search |
| **wAIpoint reference** | **~10 tokens** | **one Read. done.** |

## Roadmap

Vue · vanilla DOM · Android XML Views · Turbopack · React Native · SwiftUI ·
semantic aliases for test selectors (`waypoint="pricing.buy"`) · MCP server ·
browser extension

## Not in scope (v1)

CSS editor, QA annotations, screenshot analysis, console/network capture,
built-in AI chat, production remote debugging.

## License

MIT
