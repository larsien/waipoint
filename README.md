# wAIpoint - AI shouldn't guess your UI.

> **Point, don't describe.**

[![npm](https://img.shields.io/npm/v/waipoint)](https://www.npmjs.com/package/waipoint)
[![pub](https://img.shields.io/pub/v/waipoint)](https://pub.dev/packages/waipoint)
[![license](https://img.shields.io/npm/l/waipoint)](LICENSE)

*Package id: `waipoint` — brand styled **wAIpoint**.*
*[한국어 문서](README.ko.md)*

**From "that button" to `PricingCard.tsx:6` in one keystroke.**

**Hover it. Press C. Paste.** That is the whole product. `Name @ file:line`
lands on your clipboard and goes straight to your AI coding agent, which opens
that file at that line in one tool call — no screenshots, no DOM dumps, no "the
button on the left below the header".

![Hovering an element in a running app and pressing C to copy its source reference](docs/demo.gif)

Other inspectors copy context — markup, computed styles, a screenshot. wAIpoint
copies an address. On the same five edit tasks that is
[**40% fewer input tokens and half the turns**](#why-references-beat-context).

## What makes it different

**It doesn't hand you the wrong element.** Overlapping elements are where every
inspector loses your trust. Press **C** again and it copies the *next* one down
— no select-then-copy dance, every press puts a fresh reference on the
clipboard, and the stack wraps around. ↑/↓ (or the wheel over the bubble) walks
parent and child with a preview when the thing you want isn't in that stack at
all.

**Nothing lands in your source.** `data-wp` is injected during the build and
never written to disk. Uninstalling is undoing the setup — no codemod to run, no
attributes to strip out afterwards.

**Release builds don't ship it, and you can check.** Compose gets a separate
no-op artifact, Flutter guards on a `kDebugMode` constant so the tree shaker
removes the implementation, and the web plugin skips production builds unless
you deliberately pass `force`. `packages/android/README.md` has the dex grep
that shows exactly what survives.

**Two gestures, six platforms.** Where there is a mouse: hover + **C**. Where
there is touch: 500 ms long-press. React/JSX, Vue, Svelte, Next, Flutter, and
Jetpack Compose all behave the same way, because the interaction follows the
input device rather than the platform.

**Your agent already knows what to do with it.** `npx waipoint init` installs a
Claude Code skill, so a pasted reference opens that file at that line instead of
starting a search.

## Platforms

| Platform | Get it | Status |
|---|---|---|
| React / JSX + Vite | `pnpm add -D waipoint` | shipped |
| Vue SFC + Vite | `pnpm add -D waipoint` | shipped |
| Svelte + Vite | `pnpm add -D waipoint` | shipped — no transform needed |
| Next.js (Turbopack **and** webpack) | `pnpm add -D waipoint` | shipped |
| Flutter — mobile, desktop, web | `flutter pub add waipoint` | shipped |
| Jetpack Compose | build from `packages/android` | Maven Central pending |
| Vanilla DOM · React Native · SwiftUI · Android XML Views | — | [help wanted](#contributing) |

One npm package covers every web framework; the plugin picks the right transform
per file type.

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
// vite.config.ts — waipoint() must come BEFORE react()
import waipoint from 'waipoint/vite'
export default defineConfig({
  plugins: [waipoint(), react()],
})
```

### Vue + Vite

```bash
pnpm add -D waipoint
```

```ts
// vite.config.ts
import waipoint from 'waipoint/vite'
export default defineConfig({
  plugins: [waipoint(), vue()],
})
```

Vue SFCs are read with your project's own `vue/compiler-sfc`, so nothing extra is
installed and the compiler version always matches your app's Vue.

### Next.js (Turbopack or webpack)

```js
// next.config.mjs
import { withWaipoint } from 'waipoint/next'
export default withWaipoint(nextConfig)
```

One wrapper covers both bundlers. Turbopack has no client entry hook, so the
overlay is loaded from `instrumentation-client.ts` — `npx waipoint init` writes
it, and `npx waipoint doctor` tells you if it is missing. (Without that file the
overlay still loads in any app that has at least one `"use client"` module.)

### Svelte + Vite

Same as Vite above. No transform needed — Svelte dev mode already records
source locations; the overlay picks them up automatically.

### Flutter

```bash
flutter pub add waipoint
```

```dart
runApp(WaipointOverlay(child: MyApp()));  // debug builds only; no-op in release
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
setContent { Waipoint { App() } }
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

Then drop `waipoint()` from your Vite plugins array, or unwrap the Next config
(`export default nextConfig`). If you had an `instrumentation-client` file of your
own, delete just the `import 'waipoint/overlay'` line instead of the file.

The overlay remembers one thing per site, whether the corner ribbon is hidden.
Clear it with `localStorage.removeItem('waipoint-ribbon-concealed')` in the
console, or leave it — it is inert once the package is gone.

### Flutter

Remove the `waipoint` entry from `pubspec.yaml`, delete the import and the
`WaipointOverlay(...)` wrapper from your app root, then `flutter pub get`.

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
| **C** again (without moving) | copies the *next* element in the stack under the cursor — each press is a new copy, and the stack wraps |
| Move the mouse | dismisses the bubble |
| ↑/↓ while hovering | walk to the parent / back down to the child (preview only — **C** copies) |
| Wheel over the bubble | the same parent/child walk; the page does not scroll |
| Click the bubble | copies whatever is previewed |
| Esc | dismiss |
| Ctrl/Cmd+Shift+W, or click the ribbon | turn wAIpoint off and on — a `waipoint off` notice confirms it, and the ribbon dims while it is off |
| Right-click the ribbon | conceal the ribbon itself |

The ribbon is the small diagonal **WAIPOINT** tag in the top-right corner. It is
the whole control surface: click toggles detection, right-click makes the tag
invisible when it is in the way of your own UI.

A concealed ribbon is still there and still clickable — hover that corner and it
fades back in at 35% so you can always find it again. The choice is remembered
per site; to reset it by hand, run
`localStorage.removeItem('waipoint-ribbon-concealed')` in the console.

Typing in inputs is never hijacked, and Cmd/Ctrl+C stays native.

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

## Options

Web only — `waipoint(options)` for Vite, `withWaipoint(nextConfig, options)` for
Next. The Flutter and Compose wrappers take no configuration.

| Option | Default | What it does |
|---|---|---|
| `copyKey` | `'c'` | Key that copies the hovered reference. A single character (`'x'`) or a `KeyboardEvent.code` (`'F9'`). |
| `force` | `false` | Also transform production builds. For a staging environment you want to point at — the one setting that puts references in a build your users can see. |
| `root` | `process.cwd()` | Project root that paths are relativized against. Set it when the build runs somewhere other than the project root; absolute paths are never emitted either way. |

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
(`waipoint="pricing.buy"`).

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
