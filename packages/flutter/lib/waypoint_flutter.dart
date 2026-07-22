/// Point at a widget, copy `Name @ file:line`, paste to your AI agent.
///
/// Wrap your app once:
///
/// ```dart
/// void main() => runApp(const WaypointOverlay(child: MyApp()));
/// ```
///
/// In a debug build, long-pressing any widget shows a bubble with a source
/// reference such as `PricingCard @ src/pricing_card.dart:12`. Tapping the
/// bubble copies it to the clipboard.
///
/// In a release build [WaypointOverlay] returns its child unchanged and the
/// rest of this package is tree-shaken away.
library waypoint_flutter;

export 'src/waypoint_overlay.dart' show WaypointOverlay;
