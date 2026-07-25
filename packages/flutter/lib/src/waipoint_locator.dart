import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import 'waipoint_ref.dart';

/// A resolved reference plus the global bounds of the widget it points at.
///
/// The bounds drive the desktop hover/cycle outline; they are null when the
/// resolved element has no attached render object.
class WaipointHit {
  /// Creates a hit pairing [ref] with the on-screen [bounds] it resolves to.
  const WaipointHit(this.ref, this.bounds);

  /// The source reference of the widget.
  final WaipointRef ref;

  /// Global (screen) bounds of the widget, or null when unavailable.
  final Rect? bounds;
}

/// Resolves a screen coordinate to the source location of the widget under it.
///
/// This leans on `--track-widget-creation`, which the Flutter tool enables by
/// default for debug builds. Every widget built by instrumented code carries a
/// creation location, which the framework serialises into the widget
/// inspector's JSON as `creationLocation: {file, line, column}`.
///
/// ### Why not `WidgetInspectorService.getSelectedSummaryWidget`?
///
/// That is the service-protocol entry point DevTools uses, and it does the
/// right ancestor walk, but it has two costs we do not want in-process: it
/// mutates the global `WidgetInspectorService.instance.selection` (clobbering
/// an attached DevTools session), and it retains every serialised object in a
/// named group that can only be released through the `@protected`
/// `disposeGroup`.
///
/// Instead we drive the same public serialisation machinery directly. Omitting
/// `groupName` makes [InspectorSerializationDelegate] *non-interactive*: it
/// emits `creationLocation` but registers nothing, so there is no handle to
/// dispose and no leak per long-press.
///
/// Note on the API name: the framework has never shipped a public
/// `getSelectedLocalWidget`. The local-project ancestor walk it would have
/// provided is reimplemented here — so a long-press landing on a framework
/// internal (`Semantics`, `RawGestureDetector`, `_InkFeatures`, ...) still
/// resolves to the developer's own widget.
///
/// ### Deciding what counts as "the developer's own widget"
///
/// The serialised node carries a `createdByLocalProject` flag, but it is not
/// trustworthy here. Unless a DevTools client has called
/// `setPubRootDirectories`, the framework falls back to the heuristic
/// `!file.contains('packages/flutter/')` (itself marked with a TODO upstream),
/// which misfires for any project that happens to live under a
/// `packages/flutter/` directory — including this repository.
///
/// So Waipoint anchors on the developer's own code instead: [libRootFor]
/// reads the creation location of the `WaipointOverlay` call site, which is by
/// definition in the user's project, and derives the `<project>/lib/` prefix
/// from it. A widget is local when its creation location starts with that
/// prefix. When the anchor cannot be derived (the overlay was created outside
/// a `lib/` directory, e.g. from a test), we fall back to excluding well-known
/// foreign roots.
///
/// Every access is defensive: the inspector JSON is a service-protocol payload
/// with weak compatibility guarantees, so any failure returns null and the
/// caller shows a short hint instead.
abstract final class WaipointLocator {
  /// Hits within this distance of a render object's edge get priority, so thin
  /// widgets (dividers, borders) stay selectable. Mirrors the framework
  /// inspector's own margin.
  static const double _edgeHitMargin = 2.0;

  /// Safety valve for the ancestor walk; real trees are far shallower.
  static const int _maxAncestorWalk = 300;

  /// Roots that are never the developer's own code. Used only when no
  /// `lib/` anchor could be derived — see the class doc.
  static final RegExp _foreignRoot = RegExp(
    r'/\.pub-cache/|/packages/flutter(_[a-z_]+)?/lib/src/',
  );

  /// Derives the `<project>/lib/` prefix that marks the developer's own code,
  /// from the creation location of [element].
  ///
  /// [element] should be the `WaipointOverlay` element: its creation location
  /// is the line in the user's own source where `WaipointOverlay(...)` was
  /// written. Returns null when that location is unavailable or not under a
  /// `lib/` directory.
  static String? libRootFor(Element element) {
    try {
      final WidgetInspectorService service = WidgetInspectorService.instance;
      if (!service.isWidgetCreationTracked()) {
        return null;
      }
      final Object? location =
          element.toDiagnosticsNode().toJsonMap(_delegate(service))
              ['creationLocation'];
      if (location is! Map) {
        return null;
      }
      final Object? file = location['file'];
      if (file is! String) {
        return null;
      }
      final String path = _toPath(file);
      const String marker = '/lib/';
      final int index = path.lastIndexOf(marker);
      return index == -1 ? null : path.substring(0, index + marker.length);
    } catch (_) {
      return null;
    }
  }

  /// Returns the source reference for the widget at [globalPosition], or null
  /// when nothing under that point has a usable creation location.
  ///
  /// [root] is the render object of the subtree to search — normally the
  /// wrapped app, so the overlay's own widgets are never candidates.
  ///
  /// [libRoot] is the anchor from [libRootFor]; see the class doc.
  static WaipointRef? locate(
    Offset globalPosition,
    RenderObject root, {
    String? libRoot,
  }) {
    final List<WaipointHit> hits =
        locateAll(globalPosition, root, libRoot: libRoot);
    return hits.isEmpty ? null : hits.first.ref;
  }

  /// Returns every distinct local-project widget under [globalPosition], most
  /// specific first, each paired with its on-screen bounds.
  ///
  /// This is the same resolution [locate] performs, but it keeps going past
  /// the first hit so the desktop C-key path can cycle through overlapping
  /// widgets. Duplicates (several render objects resolving to the same source
  /// reference) are collapsed, preserving first-seen order.
  ///
  /// This is the expensive path — it drives the inspector serialisation — so
  /// call it only on demand (a long-press or a C press), never on hover.
  static List<WaipointHit> locateAll(
    Offset globalPosition,
    RenderObject root, {
    String? libRoot,
  }) {
    try {
      final WidgetInspectorService service = WidgetInspectorService.instance;
      if (!service.isWidgetCreationTracked()) {
        // Release/profile build, or debug without --track-widget-creation.
        return const <WaipointHit>[];
      }

      final DiagnosticsSerializationDelegate delegate = _delegate(service);
      final List<WaipointHit> out = <WaipointHit>[];

      for (final RenderObject hit in _hitTest(globalPosition, root)) {
        final Element? element = (hit.debugCreator as DebugCreator?)?.element;
        if (element == null) {
          continue;
        }
        final WaipointHit? resolved =
            _nearestLocalHit(element, delegate, libRoot);
        if (resolved != null &&
            !out.any((WaipointHit h) => h.ref == resolved.ref)) {
          out.add(resolved);
        }
      }
      return out;
    } catch (_) {
      // Never let a debug-only convenience take the app down.
      return const <WaipointHit>[];
    }
  }

  /// Global bounds of the top-most render object under [globalPosition], or
  /// null when nothing is there.
  ///
  /// Purely geometric — it does **not** touch the widget inspector — so it is
  /// cheap enough to run on every mouse-hover frame to draw the outline. The
  /// source reference is resolved separately (and lazily) when C is pressed.
  static Rect? boundsAt(Offset globalPosition, RenderObject root) {
    try {
      for (final RenderObject hit in _hitTest(globalPosition, root)) {
        if (!hit.attached) {
          continue;
        }
        return MatrixUtils.transformRect(
            hit.getTransformTo(null), hit.paintBounds);
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  /// A non-interactive serialisation delegate — see the class doc.
  ///
  /// `InspectorSerializationDelegate` is marked @visibleForTesting, but it is
  /// exported from package:flutter/widgets.dart and is the only way to have
  /// the framework emit `creationLocation`. A hand-rolled
  /// [DiagnosticsSerializationDelegate] cannot: the location properties come
  /// from this class's own `additionalNodeProperties`. If a future SDK removes
  /// it, this file fails to compile rather than silently misbehaving — see the
  /// Verification section in README.md.
  static DiagnosticsSerializationDelegate _delegate(
    WidgetInspectorService service,
  ) {
    // ignore: invalid_use_of_visible_for_testing_member
    return InspectorSerializationDelegate(
      service: service,
      subtreeDepth: 0,
      includeProperties: false,
    );
  }

  /// Walks up from [element] to the nearest widget created by the local
  /// project and returns its reference paired with its on-screen bounds.
  static WaipointHit? _nearestLocalHit(
    Element element,
    DiagnosticsSerializationDelegate delegate,
    String? libRoot,
  ) {
    int walked = 0;
    for (final Element candidate in element.debugGetDiagnosticChain()) {
      if (walked++ >= _maxAncestorWalk) {
        break;
      }
      final WaipointRef? ref = _refFromNode(
        candidate.toDiagnosticsNode().toJsonMap(delegate),
        libRoot,
      );
      if (ref != null) {
        return WaipointHit(ref, _globalBoundsOf(candidate));
      }
    }
    return null;
  }

  /// Global bounds of [element]'s render object, or null when it has none.
  static Rect? _globalBoundsOf(Element element) {
    final RenderObject? object = element.findRenderObject();
    if (object == null || !object.attached) {
      return null;
    }
    return MatrixUtils.transformRect(
        object.getTransformTo(null), object.paintBounds);
  }

  /// Parses a serialised inspector node into a [WaipointRef], or null when the
  /// node has no usable location or is not the developer's own code.
  ///
  /// Visible for testing.
  static WaipointRef? parseInspectorNode(
    Map<String, Object?> node, {
    String? libRoot,
  }) =>
      _refFromNode(node, libRoot);

  static WaipointRef? _refFromNode(Map<String, Object?> node, String? libRoot) {
    final Object? location = node['creationLocation'];
    if (location is! Map) {
      return null;
    }
    final Object? file = location['file'];
    final Object? line = location['line'];
    if (file is! String || line is! int) {
      return null;
    }

    final String absolute = _toPath(file);
    if (!_isLocal(absolute, libRoot)) {
      return null;
    }

    final String? path = _relativize(absolute);
    if (path == null) {
      return null;
    }

    return WaipointRef(
      name: _widgetName(node, location),
      path: path,
      line: line,
    );
  }

  /// Whether [path] is part of the developer's own project.
  static bool _isLocal(String path, String? libRoot) {
    if (libRoot != null) {
      return path.startsWith(libRoot);
    }
    return !_foreignRoot.hasMatch(path);
  }

  /// Matches any URI scheme prefix, e.g. `file://`, `org-dartlang-app:///`.
  static final RegExp _uriScheme = RegExp(r'^[a-zA-Z][\w+.\-]*:/*');

  /// Decodes a URI to a plain rooted path, leaving plain paths alone.
  ///
  /// `file://` goes through [Uri.parse] so spaces and non-ASCII names are
  /// percent-decoded. Flutter Web (DDC) reports schemes like
  /// `org-dartlang-app:///lib/main.dart` — strip the scheme and keep the path
  /// rooted so `/lib/` relativization still applies.
  static String _toPath(String fileUri) {
    if (fileUri.startsWith('file://')) {
      return Uri.parse(fileUri).path;
    }
    final Match? scheme = _uriScheme.firstMatch(fileUri);
    return scheme == null ? fileUri : '/${fileUri.substring(scheme.end)}';
  }

  /// Turns `/Users/me/app/lib/src/pricing_card.dart` into
  /// `src/pricing_card.dart`.
  ///
  /// Everything up to and including the last `/lib/` segment is dropped, which
  /// both shortens the reference and guarantees no absolute path from the
  /// developer's machine reaches the clipboard. Files outside a `lib/`
  /// directory (`test/`, `bin/`, ...) fall back to the last two segments.
  static String? _relativize(String path) {
    if (path.isEmpty) {
      return null;
    }

    const String marker = '/lib/';
    final int index = path.lastIndexOf(marker);
    if (index != -1) {
      return path.substring(index + marker.length);
    }

    final List<String> segments =
        path.split('/').where((String s) => s.isNotEmpty).toList();
    if (segments.isEmpty) {
      return null;
    }
    return segments.length >= 2
        ? segments.sublist(segments.length - 2).join('/')
        : segments.last;
  }

  /// Extracts the widget type name.
  ///
  /// `creationLocation.name` is the widget's type as recorded by
  /// `--track-widget-creation` and is preferred: it is already clean. The
  /// node's `description` is `Widget.toStringShort()`, which appends `-$key`
  /// when the widget has a key; Dart type names cannot contain `-`, so
  /// splitting on it is safe.
  static String _widgetName(Map<String, Object?> node, Map<Object?, Object?> location) {
    final Object? name = location['name'];
    if (name is String && name.isNotEmpty) {
      return name;
    }
    final Object? description = node['description'];
    if (description is String && description.isNotEmpty) {
      return description.split('-').first.trim();
    }
    return 'Widget';
  }

  /// Returns render objects containing [position], most specific first.
  ///
  /// This is a geometric search over the render tree rather than a
  /// [RenderBox.hitTest], because hit testing skips render objects that opt out
  /// of pointer events — exactly the padding, borders and decorations a
  /// developer is most likely to be pointing at. Ported from the framework's
  /// own `WidgetInspector` so selection behaviour matches DevTools.
  static List<RenderObject> _hitTest(Offset position, RenderObject root) {
    final List<RenderObject> regularHits = <RenderObject>[];
    final List<RenderObject> edgeHits = <RenderObject>[];

    _hitTestHelper(
      regularHits,
      edgeHits,
      position,
      root,
      root.getTransformTo(null),
    );

    double area(RenderObject object) {
      final Size size = object.semanticBounds.size;
      return size.width * size.height;
    }

    // Smallest area first: the most specific widget under the finger.
    regularHits
        .sort((RenderObject a, RenderObject b) => area(a).compareTo(area(b)));

    return <RenderObject>{...edgeHits, ...regularHits}.toList();
  }

  static bool _hitTestHelper(
    List<RenderObject> hits,
    List<RenderObject> edgeHits,
    Offset position,
    RenderObject object,
    Matrix4 transform,
  ) {
    bool hit = false;
    final Matrix4? inverse = Matrix4.tryInvert(transform);
    if (inverse == null) {
      // Not invertible: the object is not visible and cannot be hit.
      return false;
    }
    final Offset localPosition = MatrixUtils.transformPoint(inverse, position);

    final List<DiagnosticsNode> children = object.debugDescribeChildren();
    for (int i = children.length - 1; i >= 0; i -= 1) {
      final DiagnosticsNode diagnostics = children[i];
      if (diagnostics.style == DiagnosticsTreeStyle.offstage ||
          diagnostics.value is! RenderObject) {
        continue;
      }
      final RenderObject child = diagnostics.value! as RenderObject;
      final Rect? paintClip = object.describeApproximatePaintClip(child);
      if (paintClip != null && !paintClip.contains(localPosition)) {
        continue;
      }

      final Matrix4 childTransform = transform.clone();
      object.applyPaintTransform(child, childTransform);
      if (_hitTestHelper(hits, edgeHits, position, child, childTransform)) {
        hit = true;
      }
    }

    final Rect bounds = object.semanticBounds;
    if (bounds.contains(localPosition)) {
      hit = true;
      // Edge hits get priority so thin widgets remain reachable.
      if (!bounds.deflate(_edgeHitMargin).contains(localPosition)) {
        edgeHits.add(object);
      }
    }
    if (hit) {
      hits.add(object);
    }
    return hit;
  }
}
