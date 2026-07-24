# waipoint_flutter

**Your tokens are precious. Point, don't describe.**

Point at any widget in your running app and copy a reference like:

```
PricingCard @ src/pricing_card.dart:12
```

Paste that into Claude Code, Cursor, or any AI agent. It opens the exact file
and line — no "the icon above the login button on the left" and no grep.

Other inspectors copy context. Waypoint replaces it with a reference.

## Setup

One line. Wrap your app:

```dart
import 'package:waipoint_flutter/waipoint_flutter.dart';

void main() => runApp(const WaypointOverlay(child: MyApp()));
```

That's the whole integration. No annotations, no build config, no codegen.

## Usage

Run a **debug** build (`flutter run`). The UX follows your input device, not
the platform — the same build does the right thing whether you drive it with a
mouse or a finger, including Flutter Web on a laptop vs. a phone.

**Desktop / web (mouse + keyboard):**

1. **Hover** a widget — it gets outlined (no copy, nothing resolved yet).
2. Press **C** — the reference is resolved and copied, with a "✓ Copied" bubble.
3. Press **C** again — cycle to the next widget stacked underneath the cursor
   (a card, then its row, then the list…). Moving the mouse resets the cycle.
4. **Cmd/Ctrl+Shift+W** toggles Waypoint on/off.

`C` is ignored while a text field is focused (so you can still type), and
`Cmd/Ctrl+C` always falls through to the platform's own copy.

**Mobile (touch):**

1. **Long-press** any widget for 500ms — the reference is copied immediately.
2. A "✓ Copied" bubble confirms it, then fades. Tap elsewhere to dismiss early.
3. **Double-tap the top-right corner** toggles Waypoint on/off.

Nothing branches on `kIsWeb` or `Platform`. Hover events come only from a mouse
or stylus and long-presses only from touch, so each device naturally lands on
its own path. Waypoint observes input with a raw `Listener` and a passive
`HardwareKeyboard` handler that never consumes keys, so it never enters the
gesture arena and never steals a shortcut: your app's taps, drags, scrolls,
long-presses and keys all keep working exactly as before.

### Cost note

Hovering only draws an outline from a cheap geometric hit-test — it does **not**
touch the widget inspector. The (heavier) source resolution runs only when you
actually press **C** or long-press, so idle mouse movement stays free.

### What the reference points at

The **deepest widget written in your own code** at that point — the line that
actually built what you pointed at. Framework internals (`Padding`, `Semantics`,
`RawGestureDetector`, ...) and widgets from pub packages are skipped
automatically.

Note this is the widget's *creation* site (where it was written), not the
declaration of its class. Pointing at a `PricingCard` inside a list gives you
the line in your list builder — which is usually the code you wanted to edit.

Paths are always relative to your package's `lib/` directory, so a reference
never leaks an absolute path from your machine.

## Release safety

`WaypointOverlay` returns its child unchanged unless `kDebugMode` is true.
Because `kDebugMode` is a compile-time constant, the guard folds away and the
entire overlay becomes unreachable, so the tree shaker drops it from release
and profile binaries. There is no flag to forget and no code to strip by hand.

Verified: in a release build of `examples/flutter`, none of the overlay's string
literals (`tap to copy`, `✓ Copied`, ...) appear in the output bundle, while the
app's own strings do. See Verification below to reproduce.

## Requirements

- Flutter >= 3.22
- A debug build. Waypoint reads widget creation locations, which require
  `--track-widget-creation` — enabled by default for debug builds by the
  Flutter tool.

If the bubble says `no location — build without --release, then hot-restart
once`, you are on a release/profile build, or the app needs one hot restart
after adding the wrapper (a hot *reload* does not re-run `main`).

## How it works

Debug builds record a creation location for every widget. Waypoint:

1. Hit-tests your widget tree geometrically at the press point (the same
   algorithm the framework's own `WidgetInspector` uses, so thin widgets and
   zero-hit-test decorations stay selectable).
2. Walks up from the hit to the nearest widget created by *your* project.
3. Reads `creationLocation` from the framework's inspector serialisation and
   formats `Name @ path:line`.

It does **not** go through the VM service protocol, does not mutate the global
inspector selection, and retains nothing — so an attached DevTools session is
unaffected.

### A note on API stability

The inspector's JSON is a service-protocol payload with weak compatibility
guarantees, so every read is defensive: any failure shows the short hint above
instead of throwing.

Two upstream details worth recording, both verified against the Flutter source:

- There is **no** public `getSelectedLocalWidget` in any Flutter release. The
  public entry points are `getSelectedWidget` (raw hit) and
  `getSelectedSummaryWidget` (nearest local-project ancestor). Waypoint uses
  neither, because both mutate global selection state and retain objects in a
  group that can only be freed through the `@protected` `disposeGroup`.
- The framework's own `createdByLocalProject` flag is **not** reliable here.
  Unless a DevTools client has called `setPubRootDirectories`, it falls back to
  the heuristic `!file.contains('packages/flutter/')` (carrying a TODO
  upstream), which misfires for any project living under a `packages/flutter/`
  directory. Waypoint instead anchors on the creation location of your own
  `WaypointOverlay(...)` call, which is by definition in your project, and
  derives the `<project>/lib/` prefix from it.

## Verification

This package ships 26 tests (`flutter test` and `flutter test --platform
chrome`) covering path relativisation, local-project anchoring,
malformed-payload handling, end-to-end resolution through a real widget tree,
gesture non-interference, the clipboard payload, and the desktop path (hover
outline without resolution, C to copy, C-again to cycle overlapping widgets,
and ignoring C while a text field is focused). Verified green on Flutter 3.22.2,
3.29.3 and 3.44.8.

To verify manually on a device:

```sh
# 1. Static analysis and tests
cd packages/flutter
flutter analyze          # expect: No issues found!
flutter test             # expect: All tests passed!

# 2. Live long-press flow
cd ../../examples/flutter
flutter create --platforms=ios,android,macos --project-name waypoint_example .
flutter run
#   touch (device / simulator):
#   - long-press a PricingCard  -> "✓ Copied", bubble shows `... @ main.dart:<line>`
#   - tap outside               -> dismisses
#   - double-tap top-right      -> "waypoint off" / "waypoint on"
#   - tap "Tapped N times"      -> counter still increments (gestures intact)
#   - scroll the list           -> no bubble (drag cancels the press)
#   mouse (macOS / web):
#   - hover a PricingCard       -> outlined, nothing copied
#   - press C                   -> "✓ Copied" `... @ main.dart:<line>`
#   - press C again             -> cycles to the row/list underneath
#   - Cmd+Shift+W               -> toggles Waypoint
#   - focus a text field, press C -> types "c", no copy
#   - paste into your AI agent  -> it opens the file directly

# 3. Release build is inert
flutter build web --release
grep -c "tap to copy" build/web/main.dart.js   # expect: 0
grep -c "Waypoint demo" build/web/main.dart.js # expect: >0 (control)
```

`examples/flutter` keeps a generated `web/` directory so step 3 runs without
extra setup; add other platforms with the `flutter create` line above.

## License

MIT
