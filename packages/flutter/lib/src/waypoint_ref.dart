/// A resolved source reference for a widget on screen.
///
/// Formatted as `Name @ path:line`, the payload shape shared by every
/// Waypoint platform integration.
class WaypointRef {
  /// Creates a reference to [name], declared at [path] line [line].
  const WaypointRef({
    required this.name,
    required this.path,
    required this.line,
  });

  /// The widget's type name, e.g. `PricingCard`.
  final String name;

  /// Project-relative source path, e.g. `src/pricing_card.dart`.
  ///
  /// Paths are relativized against the package's `lib/` directory so the
  /// reference never leaks an absolute path from the developer's machine.
  final String path;

  /// 1-based line number of the widget's creation location.
  final int line;

  /// The clipboard payload, e.g. `PricingCard @ src/pricing_card.dart:12`.
  @override
  String toString() => '$name @ $path:$line';

  @override
  bool operator ==(Object other) =>
      other is WaypointRef &&
      other.name == name &&
      other.path == path &&
      other.line == line;

  @override
  int get hashCode => Object.hash(name, path, line);
}
