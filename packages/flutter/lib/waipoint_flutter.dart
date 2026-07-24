/// Point at a widget, copy `Name @ file:line`, paste to your AI agent.
///
/// Wrap your app once:
///
/// ```dart
/// void main() => runApp(const WaypointOverlay(child: MyApp()));
/// ```
///
/// In a debug build, the reference (`PricingCard @ src/pricing_card.dart:12`)
/// is copied to the clipboard. The gesture follows your input device: with a
/// mouse, hover to outline and press **C** to copy (press C again to cycle
/// through overlapping widgets); with touch, long-press to copy immediately.
///
/// In a release build [WaypointOverlay] returns its child unchanged and the
/// rest of this package is tree-shaken away.
library waipoint_flutter;

export 'src/waypoint_overlay.dart' show WaypointOverlay;
