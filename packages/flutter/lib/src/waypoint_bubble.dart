import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'waypoint_ref.dart';

/// Shown when the reference could not be resolved.
const String kWaypointNoLocationHint =
    'no location — build without --release, then hot-restart once';

/// How long the "Copied" confirmation stays up before fading out.
const Duration _kCopiedLinger = Duration(milliseconds: 1400);
const Duration _kFadeOut = Duration(milliseconds: 200);

/// The bubble anchored near the long-pressed point. Copies the reference to
/// the clipboard as soon as it appears, shows "✓ Copied", then fades out.
///
/// Deliberately built from `package:flutter/widgets.dart` only: [WaypointOverlay]
/// usually sits *above* `MaterialApp`, where no `Material`, `Theme` or
/// `MediaQuery` ancestor exists yet.
class WaypointBubble extends StatefulWidget {
  /// Creates the bubble for [reference] anchored at [target].
  const WaypointBubble({
    super.key,
    required this.target,
    required this.reference,
    required this.onDismiss,
    this.barrier = true,
  });

  /// Global coordinate of the long-press.
  final Offset target;

  /// The resolved reference, or null when the lookup failed.
  final WaypointRef? reference;

  /// Called when the bubble should be removed.
  final VoidCallback onDismiss;

  /// Whether a full-screen tap-to-dismiss barrier sits behind the bubble.
  ///
  /// True for the touch long-press flow (tap anywhere to dismiss). False for
  /// the desktop C-key flow, where blocking the app under a barrier would be
  /// intrusive — there the bubble just fades on its own.
  final bool barrier;

  @override
  State<WaypointBubble> createState() => _WaypointBubbleState();
}

class _WaypointBubbleState extends State<WaypointBubble> {
  bool _copied = false;
  bool _fading = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    // Copy immediately on long-press — no extra tap needed. The bubble is the
    // confirmation, lingers briefly, then fades on its own.
    _copy();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _copy() {
    final WaypointRef? reference = widget.reference;
    if (reference == null || _copied) {
      return;
    }
    Clipboard.setData(ClipboardData(text: reference.toString()));
    // Plain field write: _copy runs from initState (before the first build),
    // where setState is unnecessary.
    _copied = true;
    _timer?.cancel();
    _timer = Timer(_kCopiedLinger, () {
      if (mounted) {
        setState(() => _fading = true);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      textDirection: TextDirection.ltr,
      fit: StackFit.expand,
      children: <Widget>[
        // Tapping anywhere outside the bubble closes it. The barrier only
        // exists while the bubble is up, so the app keeps all of its gestures
        // the rest of the time.
        if (widget.barrier)
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: widget.onDismiss,
            child: const SizedBox.expand(),
          ),
        CustomSingleChildLayout(
          delegate: _BubbleLayoutDelegate(widget.target),
          child: AnimatedOpacity(
            opacity: _fading ? 0.0 : 1.0,
            duration: _kFadeOut,
            onEnd: () {
              if (_fading) {
                widget.onDismiss();
              }
            },
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              // Already copied on long-press; tapping the bubble just keeps it
              // from falling through to the dismiss barrier.
              onTap: () {},
              child: _bubbleBody(),
            ),
          ),
        ),
      ],
    );
  }

  Widget _bubbleBody() {
    final WaypointRef? reference = widget.reference;
    final bool resolved = reference != null;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: const Color(0xF01B1B1F),
        borderRadius: BorderRadius.circular(8.0),
        border: Border.all(color: const Color(0x22FFFFFF)),
        boxShadow: const <BoxShadow>[
          BoxShadow(
            color: Color(0x40000000),
            blurRadius: 12.0,
            offset: Offset(0, 4),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 8.0),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text(
              resolved ? reference.toString() : kWaypointNoLocationHint,
              textDirection: TextDirection.ltr,
              style: TextStyle(
                fontFamily: 'monospace',
                fontFamilyFallback: const <String>['Menlo', 'Roboto Mono'],
                fontSize: 12.0,
                height: 1.35,
                color: resolved ? const Color(0xFFF5F5F7) : const Color(0xFFFFB4A2),
                decoration: TextDecoration.none,
                fontWeight: FontWeight.w400,
              ),
            ),
            if (resolved) ...<Widget>[
              const SizedBox(height: 4.0),
              Text(
                _copied ? '✓ Copied' : 'copying…',
                textDirection: TextDirection.ltr,
                style: TextStyle(
                  fontSize: 10.0,
                  color: _copied
                      ? const Color(0xFF7EE787)
                      : const Color(0x99F5F5F7),
                  decoration: TextDecoration.none,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Places the bubble above the long-pressed point, flipping below and clamping
/// to the viewport when there is not enough room.
class _BubbleLayoutDelegate extends SingleChildLayoutDelegate {
  const _BubbleLayoutDelegate(this.target);

  final Offset target;

  static const double _gap = 14.0;
  static const double _margin = 8.0;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) {
    return BoxConstraints.loose(
      Size(
        math.max(0.0, constraints.maxWidth - _margin * 2),
        math.max(0.0, constraints.maxHeight - _margin * 2),
      ),
    );
  }

  @override
  Offset getPositionForChild(Size size, Size childSize) {
    double x = target.dx - childSize.width / 2;
    x = x.clamp(
      _margin,
      math.max(_margin, size.width - childSize.width - _margin),
    );

    double y = target.dy - childSize.height - _gap;
    if (y < _margin) {
      // Not enough headroom: show it below the finger instead.
      y = target.dy + _gap;
    }
    y = y.clamp(
      _margin,
      math.max(_margin, size.height - childSize.height - _margin),
    );

    return Offset(x, y);
  }

  @override
  bool shouldRelayout(_BubbleLayoutDelegate oldDelegate) =>
      oldDelegate.target != target;
}
