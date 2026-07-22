# waypoint-android

**Your tokens are precious. Point, don't describe.**

Long-press any UI element in your running Compose app. A bubble appears with the
source reference of the composable under your finger. Tap it, and

```
Text @ MainActivity.kt:63
```

is on your clipboard, ready to paste into Claude Code, Cursor, or whatever agent you
are pairing with. No more "the icon at the top left of the login button" and three
rounds of `grep`.

Debug builds only — the release artifact is a no-op that composes your content and
nothing else.

## Install

Waypoint follows the LeakCanary pattern: the real implementation goes into debug
builds, an API-identical no-op goes into release builds.

```kotlin
dependencies {
    debugImplementation("dev.waypoint:waypoint-android:0.1.0")
    releaseImplementation("dev.waypoint:waypoint-android-noop:0.1.0")
}
```

Then wrap your content once:

```kotlin
setContent {
    MaterialTheme {
        Waypoint {
            App()
        }
    }
}
```

That is the whole integration. No annotations, no compiler plugin, no build config.

## How it works

1. `Waypoint` calls `Composer.collectParameterInformation()`, which makes the runtime
   retain the source information the Compose compiler already emits into debug
   builds, and publishes a `CompositionData` set through `LocalInspectionTables`.
2. A `pointerInput` observes presses on `PointerEventPass.Initial` and reports one
   held for 500 ms without moving. It never consumes anything, so your own click
   handlers, scrolling, and gestures behave exactly as they did before.
3. Only at that moment, `asTree()` (from `ui-tooling-data`) turns the recorded
   compositions into a `Group` tree. Waypoint picks the deepest group whose bounds
   contain the touch and whose source location belongs to application code.
4. The bubble shows `Name @ File.kt:42`; tapping it copies, shows `✓ Copied`, and
   disappears after 1.4 s. Tapping anywhere else dismisses it.

Compose stores only a *hash* of the package name, so framework code is filtered by
hashing a list of known `androidx.compose.*` packages — the same trick the Layout
Inspector uses. A composable from an unlisted framework package can therefore leak
through; the reference is then simply a framework file name, and long-pressing a
slightly different spot resolves it.

`asTree()` is expensive (it can take hundreds of milliseconds on a large tree), which
is why it runs once per long press and never during composition.

## Requirements

| | |
|---|---|
| Compose | BOM `2026.06.01` (Compose UI/runtime `1.11.x`) or newer |
| Kotlin | `2.2.10` (Compose compiler plugin of the same version) |
| AGP / Gradle | `8.12.1` / `8.14` |
| compileSdk / minSdk | `36` / `23` |
| JDK | 17 |

Compose `1.11` moved `LocalInspectionTables` from `androidx.compose.ui.platform` to
`androidx.compose.runtime.tooling`; this library uses the new location and therefore
requires Compose 1.11+. minSdk is 23 because Compose 1.11 itself requires it.

The Compose compiler includes source information by default, so no build
configuration is needed. If your app explicitly sets

```kotlin
composeCompiler { includeSourceInformation = false }
```

then no locations exist in the slot table and Waypoint cannot resolve anything —
remove that line for debug builds.

`@UiToolingDataApi` is an unstable API. It is opted into in exactly one file
(`SlotTreeHitTest.kt`), which is where any breakage from a Compose upgrade will show
up first.

## Known behaviour

- Waypoint reports the **deepest** application-code composable under your finger. On
  a `Button { Text("Primary") }`, that is the `Text` call — the same line you would
  want to edit anyway.
- Because Waypoint never consumes the gesture, long-pressing a button still triggers
  that button's `onClick` when you lift your finger. This is deliberate: the copy is
  only ever triggered by tapping the bubble.
- `sourceFile` is a bare file name (`LoginScreen.kt`), not a path — that is all
  Compose records. The Waypoint skill resolves it with a single `Glob`.
- An app whose own package is literally `dev.waypoint.android` would be filtered out
  as framework code.

## Verification

Everything below was run against this repository on an emulator
(`Pixel_7_API_35`, Android 15).

```bash
cd packages/android

# Library, no-op, and demo app all assemble
./gradlew :waypoint-android:assembleDebug :waypoint-android-noop:assembleRelease \
          :example:assembleDebug :example:assembleRelease

# Pure logic: reference formatting, package filtering, bubble placement
./gradlew :waypoint-android:testDebugUnitTest

# End-to-end on a device/emulator: long press resolves to a real source location,
# and tapping the bubble copies and confirms
./gradlew :waypoint-android:connectedDebugAndroidTest
```

Manual check with the demo app:

```bash
./gradlew :example:installDebug
adb shell am start -n dev.waypoint.example/.MainActivity
```

Long-press the "Primary" button for half a second. A bubble reading
`Text @ MainActivity.kt:63` appears above an outlined button; tapping it shows
`✓ Copied` and puts that line on the clipboard.

Release builds must not contain the implementation:

```bash
unzip -p ../../examples/compose/build/outputs/apk/release/example-release-unsigned.apk \
  'classes*.dex' | strings | grep -o "dev/waypoint/android/[A-Za-z]*" | sort -u
```

Debug lists `WaypointKt`, `WaypointBubbleKt`, `SlotTreeHitTestKt`, `LongPressKt`.
Release lists only `WaypointKt` (the no-op) — no hit-testing code and no source file
names.

## Layout

```
packages/android/
  waypoint-android/          # the library
  waypoint-android-noop/     # API-identical no-op for release builds
examples/compose/            # demo app, wired up as :example
```
