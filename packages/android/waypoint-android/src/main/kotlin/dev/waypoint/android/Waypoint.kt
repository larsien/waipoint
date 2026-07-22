package dev.waypoint.android

import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.InternalComposeApi
import androidx.compose.runtime.currentComposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.tooling.LocalInspectionTables
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned

/** Delay a press has to be held before the waypoint bubble appears. */
private const val LONG_PRESS_MILLIS = 500L

/**
 * Wraps your app so that long-pressing any UI element reveals a bubble with the
 * source reference of the composable under your finger. Tapping the bubble copies
 * `Name @ File.kt:42` to the clipboard, ready to paste into an AI coding agent.
 *
 * ```
 * setContent {
 *     Waypoint {
 *         App()
 *     }
 * }
 * ```
 *
 * This is the debug implementation. Depend on `waypoint-android-noop` for release
 * builds so the whole mechanism (and your source file names) never ships:
 *
 * ```
 * debugImplementation("dev.waypoint:waypoint-android:0.1.0")
 * releaseImplementation("dev.waypoint:waypoint-android-noop:0.1.0")
 * ```
 *
 * Waypoint never consumes pointer events: it observes them on
 * [androidx.compose.ui.input.pointer.PointerEventPass.Initial] and leaves them for
 * your own click handlers, so wrapping the app cannot change its behaviour.
 */
// currentComposer / compositionData are the only way to hand the *current*
// composition to the inspection tables. Same call the tooling library's
// `Inspectable` makes -- we deliberately avoid `Inspectable` itself because it also
// sets LocalInspectionMode = true, which makes libraries like Coil switch to preview
// placeholders in a running app.
@OptIn(InternalComposeApi::class)
@Composable
public fun Waypoint(content: @Composable () -> Unit) {
    // Despite the name, this is what makes the runtime *retain* the source
    // information the compiler emits: without it every group in the slot table comes
    // back with a null location and no reference can ever be resolved.
    currentComposer.collectParameterInformation()
    val tables = remember { newInspectionTables() }
    tables.add(currentComposer.compositionData)

    var target by remember { mutableStateOf<WaypointTarget?>(null) }
    var coordinates by remember { mutableStateOf<LayoutCoordinates?>(null) }

    Box(
        modifier = Modifier
            .onGloballyPositioned { coordinates = it }
            .waypointLongPress(LONG_PRESS_MILLIS) { offset ->
                val root = coordinates ?: return@waypointLongPress
                if (!root.isAttached) return@waypointLongPress
                val inWindow = root.localToWindow(offset)
                // asTree() walks the whole slot table and can take hundreds of
                // milliseconds, so it runs here -- once per long press -- and never
                // as part of composition.
                findTargetAt(tables, inWindow)?.let { target = it }
            },
        // Keep layout identical to an un-wrapped app: without this, children would
        // be measured with min constraints of 0 instead of the incoming ones.
        propagateMinConstraints = true,
    ) {
        CompositionLocalProvider(LocalInspectionTables provides tables) {
            content()
        }

        target?.let { current ->
            WaypointBubble(
                target = current,
                rootCoordinates = coordinates,
                onDismiss = { target = null },
            )
        }
    }
}
