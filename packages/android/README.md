# waipoint-android

**Your tokens are precious. Point, don't describe.**

Long-press any UI element in your running Compose app. The source reference of the
composable under your finger —

```
Text @ MainActivity.kt:63
```

— is copied to your clipboard **immediately**; a bubble pops up to confirm and fades
on its own. Paste it into Claude Code, Cursor, or whatever agent you are pairing with.
No more "the icon at the top left of the login button" and three rounds of `grep`.

Double-tap the top-right corner to toggle wAIpoint off (and on again) when you just
want to use the app.

Debug builds only — the release artifact is a no-op that composes your content and
nothing else.

## Install

wAIpoint follows the LeakCanary pattern: the real implementation goes into debug
builds, an API-identical no-op goes into release builds.

```kotlin
dependencies {
    debugImplementation("io.github.larsien:waipoint-android:0.2.0")
    releaseImplementation("io.github.larsien:waipoint-android-noop:0.2.0")
}
```

Then wrap your content once:

```kotlin
setContent {
    MaterialTheme {
        Waipoint {
            App()
        }
    }
}
```

That is the whole integration. No annotations, no compiler plugin, no build config.

## How it works

1. `Waipoint` calls `Composer.collectParameterInformation()` **once**, which makes the
   runtime retain the source information the Compose compiler already emits into debug
   builds, and publishes a `CompositionData` set through `LocalInspectionTables`. It
   must be called exactly once: re-invoking it on later recompositions strips the
   retained source info from any content that did not itself recompose.
2. A `pointerInput` observes presses on `PointerEventPass.Initial` and reports one
   held for 500 ms without moving. It never consumes anything, so your own click
   handlers, scrolling, and gestures behave exactly as they did before.
3. Only at that moment, `asTree()` (from `ui-tooling-data`) turns the recorded
   compositions into a `Group` tree. wAIpoint picks the deepest group whose bounds
   contain the touch and whose source location belongs to application code, and copies
   the reference to the clipboard right away.
4. The bubble is only a confirmation: it shows `Name @ File.kt:42` with a `✓ Copied`
   line, lingers 1.4 s, then fades out. Tapping the bubble does nothing (the copy has
   already happened); tapping anywhere else dismisses it at once.
5. A separate observer watches the top-right 64 dp corner for a double tap (again
   observe-only, never consuming — a single tap still reaches the app) and toggles
   detection on or off, showing a brief `waipoint on`/`waipoint off` notice. While
   off, no long press is resolved.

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

then no locations exist in the slot table and wAIpoint cannot resolve anything —
remove that line for debug builds.

`@UiToolingDataApi` is an unstable API. It is opted into in exactly one file
(`SlotTreeHitTest.kt`), which is where any breakage from a Compose upgrade will show
up first.

## Known behaviour

- wAIpoint reports the **deepest** application-code composable under your finger. On
  a `Button { Text("Primary") }`, that is the `Text` call — the same line you would
  want to edit anyway.
- Because wAIpoint never consumes the gesture, long-pressing a button still triggers
  that button's `onClick` when you lift your finger. This is deliberate: wAIpoint only
  copies, and only ever from a long press it observed — it never blocks the app.
- `sourceFile` is a bare file name (`LoginScreen.kt`), not a path — that is all
  Compose records. The wAIpoint skill resolves it with a single `Glob`.
- An app whose own package is literally `dev.waipoint.android` would be filtered out
  as framework code.

## Verification

Everything below was run against this repository on an emulator (Android 14/15).

```bash
cd packages/android

# Library, no-op, and demo app all assemble
./gradlew :waipoint-android:assembleDebug :waipoint-android-noop:assembleRelease \
          :example:assembleDebug :example:assembleRelease

# Pure logic: reference formatting, package filtering, bubble placement,
# corner detection, toggle notice text
./gradlew :waipoint-android:testDebugUnitTest

# End-to-end on a device/emulator: long press resolves to a real source location and
# copies on its own, and the corner double tap gates detection on and off
./gradlew :waipoint-android:connectedDebugAndroidTest
```

Manual check with the demo app:

```bash
./gradlew :example:installDebug
adb shell am start -n dev.waipoint.example/.MainActivity
```

Long-press the "Primary" button for half a second: a bubble reading
`Text @ MainActivity.kt:63` (plus `✓ Copied`) appears above an outlined button and
that line is already on the clipboard — no tap needed. Double-tap the top-right
corner to see `waipoint off`; long presses then do nothing until you double-tap it
again.

Release builds must not contain the implementation:

```bash
unzip -p ../../examples/compose/build/outputs/apk/release/example-release-unsigned.apk \
  'classes*.dex' | strings | grep -o "dev/waipoint/android/[A-Za-z]*" | sort -u
```

Debug lists `WaipointKt`, `WaipointBubbleKt`, `SlotTreeHitTestKt`, `LongPressKt`.
Release lists only `WaipointKt` (the no-op) — no hit-testing code and no source file
names.

## Layout

```
packages/android/
  waipoint-android/          # the library
  waipoint-android-noop/     # API-identical no-op for release builds
examples/compose/            # demo app, wired up as :example
```
