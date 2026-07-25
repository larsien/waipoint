import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'waipoint_bubble.dart';
import 'waipoint_locator.dart';
import 'waipoint_ref.dart';

/// Wraps your app so any widget can be long-pressed to copy its source
/// reference.
///
/// ```dart
/// void main() => runApp(const WaipointOverlay(child: MyApp()));
/// ```
///
/// The UX splits by input device, not by platform:
///
/// * **Mouse / trackpad** (desktop, or Flutter Web on a laptop): hovering
///   outlines the widget under the cursor; pressing **C** resolves and copies
///   it, and pressing C again cycles through the widgets stacked underneath.
/// * **Touch** (phones, tablets): long-press a widget for 500ms and its
///   reference is copied immediately, with a "✓ Copied" bubble.
///
/// Nothing branches on `kIsWeb` or `Platform`: mouse hover events and touch
/// long-presses are distinct pointer streams, so each device naturally gets
/// its own path. The reference looks like
/// `PricingCard @ src/pricing_card.dart:12`.
///
/// In a release build this returns [child] untouched. Because [kDebugMode] is a
/// compile-time constant, the guard below folds to an unconditional `return
/// child` and the whole overlay implementation is unreachable, so the tree
/// shaker drops it from the binary.
class WaipointOverlay extends StatelessWidget {
  /// Creates a Waipoint overlay around [child].
  const WaipointOverlay({super.key, required this.child});

  /// Your application, normally a `MaterialApp` or `CupertinoApp`.
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (!kDebugMode) {
      return child;
    }
    // `context` is this widget's own element, and its creation location is the
    // line in the user's source where `WaipointOverlay(...)` was written. That
    // anchors which files count as the developer's own code.
    return _WaipointDetector(
      libRoot: WaipointLocator.libRootFor(context as Element),
      child: child,
    );
  }
}

class _WaipointDetector extends StatefulWidget {
  const _WaipointDetector({required this.child, required this.libRoot});

  final Widget child;

  /// `<project>/lib/` prefix marking the developer's own code, or null when it
  /// could not be derived.
  final String? libRoot;

  @override
  State<_WaipointDetector> createState() => _WaipointDetectorState();
}

class _WaipointDetectorState extends State<_WaipointDetector> {
  /// Anchors the hit-test root to the wrapped app, so the overlay's own
  /// widgets can never be selected.
  final GlobalKey _appKey = GlobalKey(debugLabel: 'waipoint.app');

  Timer? _pressTimer;
  int? _pointer;
  Offset? _downPosition;

  Offset? _bubbleTarget;
  WaipointRef? _bubbleRef;
  // A fresh key per copy restarts the bubble's copy/fade state machine — even
  // when two C presses land at the same cursor position.
  int _bubbleSeq = 0;
  bool _bubbleBarrier = true;

  // Desktop mouse path: the outlined rect follows the cursor; C resolves.
  Offset? _hoverPosition;
  Rect? _outline;
  List<WaipointHit> _candidates = const <WaipointHit>[];
  int _cycleIdx = 0;

  bool _enabled = true;
  String? _notice;
  Timer? _noticeTimer;

  bool get _bubbleVisible => _bubbleTarget != null;

  @override
  void initState() {
    super.initState();
    // A global handler observes physical keys without stealing them: it always
    // returns false, so the app's own shortcuts and text input still fire.
    HardwareKeyboard.instance.addHandler(_onKey);
  }

  @override
  void dispose() {
    HardwareKeyboard.instance.removeHandler(_onKey);
    _pressTimer?.cancel();
    _noticeTimer?.cancel();
    super.dispose();
  }

  /// Double-tapping the debug-banner corner (top-right) toggles Waipoint.
  void _toggleEnabled() {
    _cancelPress();
    _noticeTimer?.cancel();
    setState(() {
      _enabled = !_enabled;
      _notice = _enabled ? 'waipoint on' : 'waipoint off';
      if (!_enabled) {
        _bubbleTarget = null;
        _bubbleRef = null;
        _outline = null;
        _candidates = const <WaipointHit>[];
        _cycleIdx = 0;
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

    // Touch path: copy immediately, tap anywhere to dismiss.
    _showBubble(
      position,
      WaipointLocator.locate(position, root, libRoot: widget.libRoot),
      barrier: true,
    );
  }

  void _showBubble(Offset target, WaipointRef? reference, {required bool barrier}) {
    setState(() {
      _bubbleTarget = target;
      _bubbleRef = reference;
      _bubbleBarrier = barrier;
      _bubbleSeq++;
    });
  }

  // --- Mouse path: hover outlines, C resolves + copies + cycles ------------

  // Hover events come only from a mouse or stylus, never touch, so this branch
  // is reached exactly when the desktop UX is wanted — no platform check.
  void _onHover(PointerHoverEvent event) {
    if (!_enabled) {
      return;
    }
    _hoverPosition = event.position;
    final RenderObject? root = _appKey.currentContext?.findRenderObject();
    if (root == null) {
      return;
    }
    // Cheap, geometry-only bounds — no inspector work on hover.
    final Rect? rect = WaipointLocator.boundsAt(event.position, root);
    if (rect == _outline) {
      // Same widget under the cursor: keep any in-progress cycle intact.
      return;
    }
    setState(() {
      _outline = rect;
      // Moving to a new widget restarts the cycle; the candidate list is
      // recomputed lazily on the next C press.
      _candidates = const <WaipointHit>[];
      _cycleIdx = 0;
    });
  }

  bool _onKey(KeyEvent event) {
    if (event is! KeyDownEvent) {
      return false;
    }
    final HardwareKeyboard keys = HardwareKeyboard.instance;

    // Cmd/Ctrl+Shift+W toggles Waipoint (matches the web overlay).
    if (event.logicalKey == LogicalKeyboardKey.keyW &&
        keys.isShiftPressed &&
        (keys.isMetaPressed || keys.isControlPressed)) {
      _toggleEnabled();
      return false;
    }

    if (!_enabled) {
      return false;
    }

    // Plain C copies. Cmd/Ctrl are excluded so the platform's own copy still
    // works, and typing into a text field is never hijacked.
    if (event.logicalKey == LogicalKeyboardKey.keyC &&
        !keys.isMetaPressed &&
        !keys.isControlPressed &&
        !_editableFocused()) {
      _copyHovered();
    }
    // Always let the key through: observe, never steal.
    return false;
  }

  /// True when a text field currently holds focus, so a bare C should type a
  /// letter rather than trigger a copy.
  static bool _editableFocused() {
    final BuildContext? context = FocusManager.instance.primaryFocus?.context;
    if (context == null) {
      return false;
    }
    if (context.widget is EditableText) {
      return true;
    }
    bool editable = false;
    context.visitAncestorElements((Element element) {
      if (element.widget is EditableText) {
        editable = true;
        return false;
      }
      return true;
    });
    return editable;
  }

  void _copyHovered() {
    final Offset? position = _hoverPosition;
    if (position == null || !mounted) {
      return;
    }
    final RenderObject? root = _appKey.currentContext?.findRenderObject();
    if (root == null) {
      return;
    }

    // Resolve lazily and cache: the first C after a move pays for the inspector
    // walk, later presses just advance through the cached candidates.
    if (_candidates.isEmpty) {
      _candidates =
          WaipointLocator.locateAll(position, root, libRoot: widget.libRoot);
      _cycleIdx = 0;
    }

    if (_candidates.isEmpty) {
      // Nothing resolved — show the "no location" hint, no barrier.
      _showBubble(position, null, barrier: false);
      return;
    }

    final WaipointHit hit = _candidates[_cycleIdx];
    _showBubble(position, hit.ref, barrier: false);
    setState(() {
      _outline = hit.bounds ?? _outline;
    });
    if (_candidates.length > 1) {
      _cycleIdx = (_cycleIdx + 1) % _candidates.length;
    }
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
            // Hover fires for mouse/stylus only — the desktop path.
            onPointerHover: _onHover,
            child: KeyedSubtree(key: _appKey, child: widget.child),
          ),
          if (_enabled && _outline != null)
            Positioned.fromRect(
              rect: _outline!,
              child: const IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: Color(0x146366F1),
                    border: Border.fromBorderSide(
                      BorderSide(color: Color(0xFF6366F1), width: 1.5),
                    ),
                    borderRadius: BorderRadius.all(Radius.circular(4.0)),
                  ),
                ),
              ),
            ),
          if (target != null)
            WaipointBubble(
              // A fresh key per copy restarts the copy/fade state machine.
              key: ValueKey<int>(_bubbleSeq),
              target: target,
              reference: _bubbleRef,
              barrier: _bubbleBarrier,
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
