# Changelog

## 0.1.0

- Initial release.
- `WaypointOverlay({required Widget child})`: long-press a widget in a debug
  build to copy `Name @ path:line` to the clipboard.
- Debug-only by a `kDebugMode` constant guard, so the implementation is
  tree-shaken out of release and profile builds.
- No dependencies beyond the Flutter SDK.
