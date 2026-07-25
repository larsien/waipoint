import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:waipoint/src/waipoint_bubble.dart';
import 'package:waipoint/src/waipoint_locator.dart';
import 'package:waipoint/src/waipoint_ref.dart';
import 'package:waipoint/waipoint.dart';

Map<String, Object?> _node({
  required String description,
  required String file,
  required int line,
  String? name,
}) {
  return <String, Object?>{
    'description': description,
    'creationLocation': <String, Object?>{
      'file': file,
      'line': line,
      'column': 12,
      if (name != null) 'name': name,
    },
  };
}

void main() {
  group('WaipointRef', () {
    test('formats as `Name @ path:line`', () {
      const WaipointRef ref = WaipointRef(
        name: 'PricingCard',
        path: 'src/pricing_card.dart',
        line: 12,
      );
      expect(ref.toString(), 'PricingCard @ src/pricing_card.dart:12');
    });
  });

  group('parseInspectorNode', () {
    test('relativizes a file URI against lib/', () {
      final WaipointRef? ref = WaipointLocator.parseInspectorNode(_node(
        description: 'PricingCard',
        file: 'file:///Users/me/app/lib/src/pricing_card.dart',
        line: 12,
      ));
      expect(ref, isNotNull);
      expect(ref!.path, 'src/pricing_card.dart');
      expect(ref.name, 'PricingCard');
      expect(ref.line, 12);
      // No absolute path may reach the clipboard.
      expect(ref.toString(), isNot(contains('/Users/')));
    });

    test('uses the last lib/ when the path contains several', () {
      final WaipointRef? ref = WaipointLocator.parseInspectorNode(_node(
        description: 'Button',
        file: 'file:///home/lib/dev/app/lib/ui/button.dart',
        line: 3,
      ));
      expect(ref!.path, 'ui/button.dart');
    });

    test('handles a percent-encoded path', () {
      final WaipointRef? ref = WaipointLocator.parseInspectorNode(_node(
        description: 'Card',
        file: 'file:///Users/me/My%20App/lib/card.dart',
        line: 7,
      ));
      expect(ref!.path, 'card.dart');
    });

    test('falls back to the last two segments outside lib/', () {
      final WaipointRef? ref = WaipointLocator.parseInspectorNode(_node(
        description: 'Harness',
        file: 'file:///Users/me/app/test/widget/harness.dart',
        line: 9,
      ));
      expect(ref!.path, 'widget/harness.dart');
    });

    test('strips the key suffix from a widget description', () {
      final WaipointRef? ref = WaipointLocator.parseInspectorNode(_node(
        description: "PricingCard-[<'pro'>]",
        file: 'file:///Users/me/app/lib/pricing_card.dart',
        line: 4,
      ));
      expect(ref!.name, 'PricingCard');
    });

    test('prefers creationLocation.name over description', () {
      final WaipointRef? ref = WaipointLocator.parseInspectorNode(_node(
        description: "PricingCard-[<'pro'>]",
        name: 'PricingCard',
        file: 'file:///Users/me/app/lib/pricing_card.dart',
        line: 4,
      ));
      expect(ref!.name, 'PricingCard');
    });

    test('accepts a node under the libRoot anchor', () {
      final WaipointRef? ref = WaipointLocator.parseInspectorNode(
        _node(
          description: 'PricingCard',
          file: 'file:///Users/me/app/lib/src/pricing_card.dart',
          line: 12,
        ),
        libRoot: '/Users/me/app/lib/',
      );
      expect(ref!.path, 'src/pricing_card.dart');
    });

    test('rejects a node outside the libRoot anchor', () {
      expect(
        WaipointLocator.parseInspectorNode(
          _node(
            description: 'Padding',
            file: 'file:///sdk/flutter/packages/flutter/lib/src/widgets/basic.dart',
            line: 99,
          ),
          libRoot: '/Users/me/app/lib/',
        ),
        isNull,
      );
    });

    test('Flutter Web: resolves the app\'s own code under the DDC scheme', () {
      // On the web the anchor derived from the WaipointOverlay call site is the
      // bare '/lib/' prefix, because DDC serves the app rooted at the scheme.
      final WaipointRef? ref = WaipointLocator.parseInspectorNode(
        _node(
          description: 'PricingCard',
          file: 'org-dartlang-app:///lib/src/pricing_card.dart',
          line: 12,
        ),
        libRoot: '/lib/',
      );
      expect(ref, isNotNull);
      expect(ref!.path, 'src/pricing_card.dart');
      expect(ref.path, isNot(contains('org-dartlang-app')));
    });

    test('Flutter Web: a package widget is not the developer\'s own code', () {
      // The Flutter analogue of pointing at a design-system button: DDC serves
      // every dependency under /packages/, which the '/lib/' anchor excludes,
      // so resolution keeps walking up to the call site in the app itself.
      for (final String file in <String>[
        'org-dartlang-app:///packages/some_design_system/src/button.dart',
        'org-dartlang-app:///packages/flutter/src/material/ink_well.dart',
      ]) {
        expect(
          WaipointLocator.parseInspectorNode(
            _node(description: 'Button', file: file, line: 40),
            libRoot: '/lib/',
          ),
          isNull,
          reason: '$file must not count as local',
        );
      }
    });

    test('without an anchor, still rejects framework and pub-cache roots', () {
      expect(
        WaipointLocator.parseInspectorNode(_node(
          description: 'Padding',
          file: 'file:///sdk/flutter/packages/flutter/lib/src/widgets/basic.dart',
          line: 99,
        )),
        isNull,
      );
      expect(
        WaipointLocator.parseInspectorNode(_node(
          description: 'Consumer',
          file: 'file:///Users/me/.pub-cache/hosted/pub.dev/provider-6.1.2/lib/src/consumer.dart',
          line: 10,
        )),
        isNull,
      );
    });

    test('returns null when creationLocation is absent', () {
      expect(
        WaipointLocator.parseInspectorNode(<String, Object?>{
          'description': 'Text',
        }),
        isNull,
      );
    });

    test('returns null on a malformed creationLocation', () {
      expect(
        WaipointLocator.parseInspectorNode(<String, Object?>{
          'description': 'Text',
          'creationLocation': <String, Object?>{'file': 42, 'line': 'nope'},
        }),
        isNull,
      );
    });
  });

  group('WaipointLocator.locate', () {
    testWidgets('resolves the local widget under the given point',
        (WidgetTester tester) async {
      await tester.pumpWidget(const _Harness());

      final RenderObject root =
          tester.renderObject(find.byType(_Harness));
      final Offset target = tester.getCenter(find.byType(_Target));

      final WaipointRef? ref = WaipointLocator.locate(target, root);

      if (!WidgetInspectorService.instance.isWidgetCreationTracked()) {
        // The test harness was compiled without --track-widget-creation.
        expect(ref, isNull);
        return;
      }

      expect(ref, isNotNull, reason: 'expected a creation location');
      // This file lives in test/, not lib/, so the two-segment fallback
      // applies. On the VM the URI keeps the test/ directory; Flutter Web
      // (org-dartlang-app scheme) flattens it to the bare filename.
      expect(ref!.path, endsWith('waipoint_locator_test.dart'));
      expect(ref.path, isNot(startsWith('/')));
      expect(ref.line, greaterThan(0));
      // Resolution stops at the *deepest widget written in the developer's own
      // code* — the Container inside _Target.build, not the _Target call site.
      // That is the line that actually draws what the user pointed at.
      expect(ref.name, 'Container');
      expect(ref.toString(), 'Container @ ${ref.path}:${ref.line}');
    });

    testWidgets('distinct widgets resolve to distinct lines',
        (WidgetTester tester) async {
      await tester.pumpWidget(const _TwoTargets());
      if (!WidgetInspectorService.instance.isWidgetCreationTracked()) {
        return;
      }
      final RenderObject root = tester.renderObject(find.byType(_TwoTargets));

      final WaipointRef? top = WaipointLocator.locate(
          tester.getCenter(find.byKey(const ValueKey<String>('top'))), root);
      final WaipointRef? bottom = WaipointLocator.locate(
          tester.getCenter(find.byKey(const ValueKey<String>('bottom'))), root);

      expect(top, isNotNull);
      expect(bottom, isNotNull);
      expect(top!.line, isNot(bottom!.line),
          reason: 'each widget must map to its own source line');
    });

    testWidgets('returns null for a point outside the subtree',
        (WidgetTester tester) async {
      await tester.pumpWidget(const _Harness());
      final RenderObject root = tester.renderObject(find.byType(_Harness));
      expect(WaipointLocator.locate(const Offset(-100, -100), root), isNull);
    });
  });

  group('WaipointOverlay', () {
    testWidgets('renders its child untouched', (WidgetTester tester) async {
      await tester.pumpWidget(const WaipointOverlay(child: _Harness()));
      expect(find.byType(_Target), findsOneWidget);
    });

    testWidgets('long-press shows a bubble, tap outside dismisses it',
        (WidgetTester tester) async {
      await tester.pumpWidget(const WaipointOverlay(child: _Harness()));

      final Offset target = tester.getCenter(find.byType(_Target));
      final TestGesture gesture = await tester.startGesture(target);
      await tester.pump(kLongPressTimeout + const Duration(milliseconds: 50));
      await gesture.up();
      await tester.pump();

      expect(find.textContaining('@'), findsOneWidget);

      // Tap far from the bubble to dismiss.
      await tester.tapAt(const Offset(5, 5));
      await tester.pump();
      expect(find.textContaining('@'), findsNothing);
    });

    testWidgets('a drag past the touch slop does not trigger the bubble',
        (WidgetTester tester) async {
      await tester.pumpWidget(const WaipointOverlay(child: _Harness()));

      final Offset target = tester.getCenter(find.byType(_Target));
      final TestGesture gesture = await tester.startGesture(target);
      await tester.pump(const Duration(milliseconds: 100));
      await gesture.moveBy(const Offset(0, kTouchSlop + 20));
      await tester.pump(kLongPressTimeout + const Duration(milliseconds: 50));
      await gesture.up();
      await tester.pump();

      expect(find.textContaining('@'), findsNothing);
    });

    testWidgets('long-press copies the reference immediately, no tap needed',
        (WidgetTester tester) async {
      final List<String> copied = <String>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (MethodCall call) async {
          if (call.method == 'Clipboard.setData') {
            copied.add((call.arguments as Map<Object?, Object?>)['text']! as String);
          }
          return null;
        },
      );
      addTearDown(() => tester.binding.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, null));

      await tester.pumpWidget(const WaipointOverlay(child: _Harness()));

      final Offset target = tester.getCenter(find.byType(_Target));
      final TestGesture gesture = await tester.startGesture(target);
      await tester.pump(kLongPressTimeout + const Duration(milliseconds: 50));
      await gesture.up();
      await tester.pump();

      final Finder bubbleText = find.textContaining('@');
      expect(bubbleText, findsOneWidget);
      final String shown = tester.widget<Text>(bubbleText).data!;

      // No tap: the copy happens the moment the bubble appears.
      expect(copied, <String>[shown]);
      expect(shown, matches(RegExp(r'^\S+ @ \S+\.dart:\d+$')));
      expect(find.text('✓ Copied'), findsOneWidget);
      // The payload must never leak an absolute path.
      expect(shown, isNot(contains('/Users/')));
    });

    testWidgets('bubble stays on screen when pressed at the corners',
        (WidgetTester tester) async {
      final Size screen = tester.view.physicalSize / tester.view.devicePixelRatio;
      for (final Offset corner in <Offset>[
        const Offset(1, 1),
        Offset(screen.width - 1, 1),
        const Offset(1, 400),
        Offset(screen.width - 1, screen.height - 1),
      ]) {
        await tester.pumpWidget(const WaipointOverlay(child: _FullBleed()));
        final TestGesture gesture = await tester.startGesture(corner);
        await tester.pump(kLongPressTimeout + const Duration(milliseconds: 50));
        await gesture.up();
        await tester.pump();

        final Finder bubble = find.textContaining('@');
        expect(bubble, findsOneWidget, reason: 'no bubble at $corner');
        final Rect box = tester.getRect(bubble);
        expect(box.left, greaterThanOrEqualTo(0.0), reason: 'clipped at $corner');
        expect(box.top, greaterThanOrEqualTo(0.0), reason: 'clipped at $corner');
        expect(box.right, lessThanOrEqualTo(screen.width),
            reason: 'clipped at $corner');
        expect(box.bottom, lessThanOrEqualTo(screen.height),
            reason: 'clipped at $corner');

        await tester.tapAt(Offset(screen.width / 2, screen.height / 2));
        await tester.pump();
      }
    });

    testWidgets('does not steal the app\'s own taps',
        (WidgetTester tester) async {
      int taps = 0;
      await tester.pumpWidget(
        WaipointOverlay(child: _Harness(onTap: () => taps++)),
      );
      await tester.tap(find.byType(_Target));
      await tester.pump();
      expect(taps, 1);
    });

    testWidgets('double-tapping the banner corner toggles waipoint',
        (WidgetTester tester) async {
      await tester.pumpWidget(const WaipointOverlay(child: _Harness()));
      if (!WidgetInspectorService.instance.isWidgetCreationTracked()) {
        return;
      }

      final Size size =
          tester.view.physicalSize / tester.view.devicePixelRatio;
      final Offset corner = Offset(size.width - 10, 10);

      Future<void> doubleTapCorner() async {
        await tester.tapAt(corner);
        await tester.pump(const Duration(milliseconds: 80));
        await tester.tapAt(corner);
        // Let the "waipoint on/off" notice appear and expire.
        await tester.pump();
        await tester.pump(const Duration(seconds: 1));
      }

      Future<void> longPressTarget() async {
        final Offset target = tester.getCenter(find.byType(_Target));
        final TestGesture gesture = await tester.startGesture(target);
        await tester.pump(kLongPressTimeout + const Duration(milliseconds: 50));
        await gesture.up();
        await tester.pump();
      }

      await doubleTapCorner(); // off
      await longPressTarget();
      expect(find.textContaining('@'), findsNothing);

      await doubleTapCorner(); // back on
      await longPressTarget();
      expect(find.textContaining('@'), findsOneWidget);
    });
  });

  group('WaipointOverlay desktop (mouse + keyboard)', () {
    // The indigo hover/cycle outline.
    final Finder outline = find.byWidgetPredicate((Widget w) =>
        w is DecoratedBox &&
        w.decoration is BoxDecoration &&
        (w.decoration as BoxDecoration).border?.top.color ==
            const Color(0xFF6366F1));

    List<String> _mockClipboard(WidgetTester tester) {
      final List<String> copied = <String>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (MethodCall call) async {
          if (call.method == 'Clipboard.setData') {
            copied.add(
                (call.arguments as Map<Object?, Object?>)['text']! as String);
          }
          return null;
        },
      );
      addTearDown(() => tester.binding.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, null));
      return copied;
    }

    Future<void> _hover(WidgetTester tester, Offset at) async {
      final TestGesture gesture =
          await tester.createGesture(kind: PointerDeviceKind.mouse);
      await gesture.addPointer(location: Offset.zero);
      addTearDown(gesture.removePointer);
      await gesture.moveTo(at);
      await tester.pump();
    }

    testWidgets('hover outlines the widget without copying anything',
        (WidgetTester tester) async {
      final List<String> copied = _mockClipboard(tester);
      await tester.pumpWidget(const WaipointOverlay(child: _Harness()));

      expect(outline, findsNothing);
      await _hover(tester, tester.getCenter(find.byType(_Target)));

      // Outline appears; nothing is resolved or copied on hover.
      expect(outline, findsOneWidget);
      expect(find.textContaining('@'), findsNothing);
      expect(copied, isEmpty);
    });

    testWidgets('C resolves and copies the hovered widget',
        (WidgetTester tester) async {
      final List<String> copied = _mockClipboard(tester);
      await tester.pumpWidget(const WaipointOverlay(child: _Harness()));
      if (!WidgetInspectorService.instance.isWidgetCreationTracked()) {
        return;
      }

      await _hover(tester, tester.getCenter(find.byType(_Target)));
      await tester.sendKeyEvent(LogicalKeyboardKey.keyC);
      await tester.pump();

      expect(copied, hasLength(1));
      expect(copied.single, matches(RegExp(r'^\S+ @ \S+\.dart:\d+$')));
      expect(find.text('✓ Copied'), findsOneWidget);
      // Desktop copy shows no full-screen dismiss barrier over the app.
      expect(
        tester.widget<WaipointBubble>(find.byType(WaipointBubble)).barrier,
        isFalse,
      );
    });

    testWidgets('pressing C again cycles to the widget stacked underneath',
        (WidgetTester tester) async {
      final List<String> copied = _mockClipboard(tester);
      await tester.pumpWidget(const WaipointOverlay(child: _Stacked()));
      if (!WidgetInspectorService.instance.isWidgetCreationTracked()) {
        return;
      }

      final Size size = tester.view.physicalSize / tester.view.devicePixelRatio;
      await _hover(tester, Offset(size.width / 2, size.height / 2));

      await tester.sendKeyEvent(LogicalKeyboardKey.keyC);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.keyC);
      await tester.pump();

      expect(copied, hasLength(2));
      // Cycling lands on a different overlapping widget (a different line).
      expect(copied[0], isNot(copied[1]));
    });

    testWidgets('a bare C is ignored while a text field has focus',
        (WidgetTester tester) async {
      final List<String> copied = _mockClipboard(tester);
      final FocusNode node = FocusNode();
      addTearDown(node.dispose);
      final TextEditingController controller = TextEditingController();
      addTearDown(controller.dispose);

      await tester.pumpWidget(WaipointOverlay(
        child: _EditableHarness(focusNode: node, controller: controller),
      ));
      if (!WidgetInspectorService.instance.isWidgetCreationTracked()) {
        return;
      }

      await _hover(tester, tester.getCenter(find.byType(EditableText)));

      // Focused: C types into the field, so Waipoint must not hijack it.
      node.requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.keyC);
      await tester.pump();
      expect(copied, isEmpty, reason: 'C must not copy while editing');

      // Unfocused: the same C now resolves and copies (proves the guard is
      // what suppressed it, not a broken hover).
      node.unfocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.keyC);
      await tester.pump();
      expect(copied, hasLength(1));
    });
  });
}

class _Harness extends StatelessWidget {
  const _Harness({this.onTap});

  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Center(child: _Target(onTap: onTap)),
    );
  }
}

/// Fills the whole viewport so a press at any corner still hits a widget.
class _FullBleed extends StatelessWidget {
  const _FullBleed();

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Container(color: const Color(0xFF101010)),
    );
  }
}

class _TwoTargets extends StatelessWidget {
  const _TwoTargets();

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: <Widget>[
          Container(
            key: const ValueKey<String>('top'),
            width: 100,
            height: 50,
            color: const Color(0xFFFF0000),
          ),
          Container(
            key: const ValueKey<String>('bottom'),
            width: 100,
            height: 50,
            color: const Color(0xFF00FF00),
          ),
        ],
      ),
    );
  }
}

class _Target extends StatelessWidget {
  const _Target({this.onTap});

  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 120,
        height: 60,
        color: const Color(0xFF2196F3),
      ),
    );
  }
}

/// Two full-bleed widgets on distinct source lines, overlapping everywhere —
/// so a single hover point stacks two cycle candidates.
class _Stacked extends StatelessWidget {
  const _Stacked();

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Stack(
        children: <Widget>[
          Positioned.fill(child: Container(color: const Color(0xFFFF0000))),
          Positioned.fill(child: Container(color: const Color(0x8000FF00))),
        ],
      ),
    );
  }
}

class _EditableHarness extends StatelessWidget {
  const _EditableHarness({required this.focusNode, required this.controller});

  final FocusNode focusNode;
  final TextEditingController controller;

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Center(
        child: SizedBox(
          width: 200,
          height: 40,
          child: EditableText(
            controller: controller,
            focusNode: focusNode,
            style: const TextStyle(color: Color(0xFF000000)),
            cursorColor: const Color(0xFF000000),
            backgroundCursorColor: const Color(0xFF888888),
          ),
        ),
      ),
    );
  }
}
