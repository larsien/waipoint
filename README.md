# wAIpoint

> **Your tokens are precious. Point, don't describe.**

[![npm](https://img.shields.io/npm/v/waipoint)](https://www.npmjs.com/package/waipoint)
[![license](https://img.shields.io/npm/l/waipoint)](LICENSE)

*Package id: `waipoint` — brand styled **wAIpoint**. On npm today; Flutter and
Compose install from source until pub.dev and Maven Central land.*
*[한국어 문서](README.ko.md)*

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

### Vue + Vite

```bash
pnpm add -D waipoint
```

```ts
// vite.config.ts
import waypoint from 'waipoint/vite'
export default defineConfig({
  plugins: [waypoint(), vue()],
})
```

Vue SFCs are read with your project's own `vue/compiler-sfc`, so nothing extra is
installed and the compiler version always matches your app's Vue.

### Next.js (Turbopack or webpack)

```js
// next.config.mjs
import { withWaypoint } from 'waipoint/next'
export default withWaypoint(nextConfig)
```

One wrapper covers both bundlers. Turbopack has no client entry hook, so the
overlay is loaded from `instrumentation-client.ts` — `npx waipoint init` writes
it, and `npx waipoint doctor` tells you if it is missing. (Without that file the
overlay still loads in any app that has at least one `"use client"` module.)

### Svelte + Vite

Same as Vite above. No transform needed — Svelte dev mode already records
source locations; the overlay picks them up automatically.

### Flutter

Not on pub.dev yet — use a path/git dependency:

```yaml
# pubspec.yaml
dependencies:
  waipoint:
    path: ../waipoint/packages/flutter   # or a git dependency
```

```dart
runApp(WaypointOverlay(child: MyApp()));  // debug builds only; no-op in release
```

Long-press any widget for 500ms — the reference is copied instantly and a
"✓ Copied" bubble confirms it.

### Android (Jetpack Compose)

Not on Maven Central yet — publishing is configured
(`io.github.larsien:waipoint-android`), so until the first release, install to
your local Maven cache with `./gradlew publishToMavenLocal` in
`packages/android` and add `mavenLocal()` to your repositories, or depend on the
projects directly. There is a separate no-op artifact for release builds:

```kotlin
// build.gradle.kts
debugImplementation(project(":waipoint-android"))
releaseImplementation(project(":waipoint-android-noop"))
```

```kotlin
setContent { Waypoint { App() } }
```

## Removing it

Nothing wAIpoint adds survives in your source: `data-wp` attributes are injected
during the build, never written to disk. Removal is undoing the setup.

### Web

```bash
pnpm remove waipoint
rm -rf .claude/skills/waipoint
rm -f instrumentation-client.ts src/instrumentation-client.ts   # only if `waipoint init` wrote it
```

Then drop `waypoint()` from your Vite plugins array, or unwrap the Next config
(`export default nextConfig`). If you had an `instrumentation-client` file of your
own, delete just the `import 'waipoint/overlay'` line instead of the file.

The overlay remembers one thing per site, whether the corner ribbon is hidden.
Clear it with `localStorage.removeItem('waipoint-ribbon-concealed')` in the
console, or leave it — it is inert once the package is gone.

### Flutter

Remove the `waipoint` entry from `pubspec.yaml`, delete the import and the
`WaypointOverlay(...)` wrapper from your app root, then `flutter pub get`.

### Android (Compose)

Remove both dependency lines from `app/build.gradle.kts` and unwrap the root
composable (`setContent { App() }`). If you installed to the local Maven cache,
`rm -rf ~/.m2/repository/io/github/larsien` clears it.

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
| Ctrl/Cmd+Shift+W or click the corner ribbon | toggle waipoint on/off |
| Right-click the corner ribbon | hide/show the ribbon (hidden = transparent but still there; hover the corner to bring it back at 35% opacity — the setting is remembered per site, so clearing it by hand means `localStorage.removeItem('waipoint-ribbon-concealed')`) |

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
| Vue | the SFC template is parsed with the project's `vue/compiler-sfc` and `data-wp` is inserted inline, so line numbers never shift |
| Svelte | reads `__svelte_meta.loc` that Svelte dev mode already attaches |
| Flutter | `--track-widget-creation` (debug default) + `WidgetInspectorService` creation locations |
| Compose | compiler `SourceInformation` (debug default) read via `ui-tooling-data` at long-press time |

## Why references beat context

Measured, not guessed. `benchmark/run.mjs` gives the same five edit tasks to
`claude -p` twice — once described in words, once as a wAIpoint reference — over
`examples/vite-react`, and records what it cost to get to the right file.
Medians of five tasks, both conditions landed the edit 5/5:

| Targeting | Input tokens | Turns to done |
|---|---:|---:|
| Natural-language description | 321,048 | 6 |
| **wAIpoint reference** | **191,363** | **3** |
| **Difference** | **−129,685 (−40%)** | **half** |

Read those absolutes with care: they include whatever the measuring machine's own
Claude Code config loads, identically in both conditions. The delta is the number
worth quoting, and it is UI-targeting cost only — not total coding tokens.
Reproduce with `node benchmark/run.mjs` (it costs real API tokens and writes
`benchmark/results.json`).

## Roadmap

Shipped: React/JSX · Vue · Svelte · Next (Turbopack + webpack) · Flutter ·
Jetpack Compose.

Planned here: vanilla DOM · semantic aliases for test selectors
(`waypoint="pricing.buy"`).

**Wanted, and a great place to contribute:** Android XML Views · React Native ·
SwiftUI · browser extension. Each is a self-contained platform adapter — the
overlay UX and the reference format are already settled, so a port is mostly
"find the source location this platform already knows about and read it back".

## Contributing

Contributions are welcome, and the native platforms above are the most valuable
ones. A port needs three things, and the existing packages are worked examples of
each:

1. **A source location** the platform records in debug builds — `packages/android`
   reads Compose's `SourceInformation`, `packages/flutter` reads widget creation
   locations, `packages/web` injects them at build time.
2. **A hit test** from a pointer position to the innermost element that has one.
3. **The same UX**: hover + **C** (and **C** again to cycle) where there is a
   mouse, 500 ms long-press where there is touch, copy `Name @ file:line` to the
   clipboard, confirm with a bubble that fades on its own. Debug builds only —
   release builds must be untouched.

Open an issue describing the platform before writing much code, so two people
don't port the same one. Bug reports and doc fixes are just as welcome.

Repo layout: `packages/web` (npm, `pnpm test`), `packages/flutter` (`flutter
test`), `packages/android` (`./gradlew :waipoint-android:testDebugUnitTest`),
`examples/*` for manual checks, `benchmark/` for the token numbers.

## Not in scope (v1)

CSS editor, QA annotations, screenshot analysis, console/network capture,
built-in AI chat, production remote debugging.

## License

MIT
