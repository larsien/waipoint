import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/widgets.dart';

import 'waypoint_bubble.dart';
import 'waypoint_locator.dart';
import 'waypoint_ref.dart';

/// Wraps your app so any widget can be long-pressed to copy its source
/// reference.
///
/// ```dart
/// void main() => runApp(const WaypointOverlay(child: MyApp()));
/// ```
///
/// Long-press a widget for 500ms: the reference
/// (`PricingCard @ src/pricing_card.dart:12`) is copied to the clipboard
/// immediately and a "✓ Copied" bubble confirms it, then fades out. Tap
/// anywhere else to dismiss it early.
///
/// In a release build this returns [child] untouched. Because [kDebugMode] is a
/// compile-time constant, the guard below folds to an unconditional `return
/// child` and the whole overlay implementation is unreachable, so the tree
/// shaker drops it from the binary.
class WaypointOverlay extends StatelessWidget {
  /// Creates a Waypoint overlay around [child].
  const WaypointOverlay({super.key, required this.child});

  /// Your application, normally a `MaterialApp` or `CupertinoApp`.
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (!kDebugMode) {
      return child;
    }
    // `context` is this widget's own element, and its creation location is the
    // line in the user's source where `WaypointOverlay(...)` was written. That
    // anchors which files count as the developer's own code.
    return _WaypointDetector(
      libRoot: WaypointLocator.libRootFor(context as Element),
      child: child,
    );
  }
}

class _WaypointDetector extends StatefulWidget {
  const _WaypointDetector({required this.child, required this.libRoot});

  final Widget child;

  /// `<project>/lib/` prefix marking the developer's own code, or null when it
  /// could not be derived.
  final String? libRoot;

  @override
  State<_WaypointDetector> createState() => _WaypointDetectorState();
}

class _WaypointDetectorState extends State<_WaypointDetector> {
  /// Anchors the hit-test root to the wrapped app, so the overlay's own
  /// widgets can never be selected.
  final GlobalKey _appKey = GlobalKey(debugLabel: 'waypoint.app');

  Timer? _pressTimer;
  int? _pointer;
  Offset? _downPosition;

  Offset? _bubbleTarget;
  WaypointRef? _bubbleRef;

  bool _enabled = true;
  String? _notice;
  Timer? _noticeTimer;

  bool get _bubbleVisible => _bubbleTarget != null;

  @override
  void dispose() {
    _pressTimer?.cancel();
    _noticeTimer?.cancel();
    super.dispose();
  }

  /// Double-tapping the debug-banner corner (top-right) toggles Waypoint.
  void _toggleEnabled() {
    _cancelPress();
    _noticeTimer?.cancel();
    setState(() {
      _enabled = !_enabled;
      _notice = _enabled ? 'waypoint on' : 'waypoint off';
      if (!_enabled) {
        _bubbleTarget = null;
        _bubbleRef = null;
      }
    });
    _noticeTimer = Timer(const Duration(milliseconds: 900), () {
      if (mounted) {
        setState(() => _notice = null);
      }
    });
  }

  // A raw [Listener] is used rather than a [GestureDetector] on purpose: it
  // observes pointer events without entering the gesture arena, so the app's
  // own taps, drags and long-presses are never stolen or delayed.

  void _onPointerDown(PointerDownEvent event) {
    if (!_enabled || _bubbleVisible || _pointer != null) {
      return;
    }
    // Ignore non-primary buttons so right-click / stylus barrel taps behave.
    if (event.buttons != kPrimaryButton) {
      return;
    }
    _pointer = event.pointer;
    _downPosition = event.position;
    _pressTimer?.cancel();
    _pressTimer = Timer(kLongPressTimeout, _onLongPress);
  }

  void _onPointerMove(PointerMoveEvent event) {
    if (event.pointer != _pointer) {
      return;
    }
    final Offset? down = _downPosition;
    // A scroll or drag is not a long-press: bail out past the touch slop.
    if (down != null && (event.position - down).distance > kTouchSlop) {
      _cancelPress();
    }
  }

  void _onPointerEnd(PointerEvent event) {
    if (event.pointer == _pointer) {
      _cancelPress();
    }
  }

  void _cancelPress() {
    _pressTimer?.cancel();
    _pressTimer = null;
    _pointer = null;
    _downPosition = null;
  }

  void _onLongPress() {
    final Offset? position = _downPosition;
    _cancelPress();
    if (position == null || !mounted) {
      return;
    }

    final RenderObject? root = _appKey.currentContext?.findRenderObject();
    if (root == null) {
      return;
    }

    final WaypointRef? reference =
        WaypointLocator.locate(position, root, libRoot: widget.libRoot);
    setState(() {
      _bubbleTarget = position;
      _bubbleRef = reference;
    });
  }

  void _dismiss() {
    if (!_bubbleVisible) {
      return;
    }
    setState(() {
      _bubbleTarget = null;
      _bubbleRef = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final Offset? target = _bubbleTarget;

    return Directionality(
      // The overlay commonly sits above MaterialApp, where there is no
      // Directionality ancestor yet.
      textDirection: Directionality.maybeOf(context) ?? TextDirection.ltr,
      child: Stack(
        textDirection: TextDirection.ltr,
        fit: StackFit.expand,
        children: <Widget>[
          Listener(
            behavior: HitTestBehavior.translucent,
            onPointerDown: _onPointerDown,
            onPointerMove: _onPointerMove,
            onPointerUp: _onPointerEnd,
            onPointerCancel: _onPointerEnd,
            child: KeyedSubtree(key: _appKey, child: widget.child),
          ),
          if (target != null)
            WaypointBubble(
              // A fresh key per press restarts the copy/fade state machine.
              key: ValueKey<Offset>(target),
              target: target,
              reference: _bubbleRef,
              onDismiss: _dismiss,
            ),
          // Invisible toggle region over the DEBUG banner corner. Double-tap
          // only, so the app's own taps there still work (they just gain the
          // usual double-tap disambiguation delay — debug-only tradeoff).
          Positioned(
            top: 0,
            right: 0,
            width: 64,
            height: 64,
            child: GestureDetector(
              behavior: HitTestBehavior.translucent,
              onDoubleTap: _toggleEnabled,
            ),
          ),
          if (_notice != null)
            IgnorePointer(
              child: Align(
                alignment: Alignment.topCenter,
                child: Padding(
                  padding: const EdgeInsets.only(top: 56.0),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: const Color(0xF01B1B1F),
                      borderRadius: BorderRadius.circular(6.0),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8.0, vertical: 4.0),
                      child: Text(
                        _notice!,
                        textDirection: TextDirection.ltr,
                        style: const TextStyle(
                          fontSize: 11.0,
                          color: Color(0xFFF5F5F7),
                          decoration: TextDecoration.none,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
