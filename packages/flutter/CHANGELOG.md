# Changelog

## 1.0.0

- **Breaking:** `WaypointOverlay` is now `WaipointOverlay`, and `WaypointRef` is
  `WaipointRef`. Every identifier, file name, and string in the package now
  spells the name the way the package does. Nothing shipped to pub.dev under the
  old spelling, so no published code breaks — this only matters if you depended
  on this package by path or git.
- The toggle notice reads `waipoint on`/`waipoint off`.
- Version jumped to 1.0.0 to line up with the npm package, which takes the same
  breaking rename in the same release. 0.2.x–0.3.x were never published here.

## 0.2.0

- Renamed the package `waipoint_flutter` → `waipoint`, matching the npm package
  and the wAIpoint brand. Import `package:waipoint/waipoint.dart`.
- Input-driven interaction instead of one fixed gesture: with a mouse, hovering
  outlines the widget and **C** copies its reference; pressing **C** again
  without moving cycles through the overlapping widgets under the cursor. With
  touch, a 500 ms long-press copies immediately.
- Flutter Web support (clipboard via the URI scheme path).
- Toggle detection on and off: Cmd/Ctrl+Shift+W with a keyboard, or double-tap
  the top-right DEBUG banner corner on touch.
- The "✓ Copied" bubble is now a confirmation that fades on its own — copying no
  longer waits for it.
- Pointer and keyboard events are observed without being consumed, so the app's
  own gestures and shortcuts keep working.

## 0.1.0

- Initial release.
- `WaipointOverlay({required Widget child})`: long-press a widget in a debug
  build to copy `Name @ path:line` to the clipboard.
- Debug-only by a `kDebugMode` constant guard, so the implementation is
  tree-shaken out of release and profile builds.
- No dependencies beyond the Flutter SDK.
