package dev.waipoint.android

import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.InternalComposeApi
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.currentComposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.tooling.LocalInspectionTables
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay

/** Delay a press has to be held before the waypoint bubble appears. */
private const val LONG_PRESS_MILLIS = 500L

/** Side of the top-right square that toggles Waypoint on a double tap. */
private const val CORNER_TOGGLE_DP = 64

/** How long the "waipoint on/off" toggle notice stays up. */
private const val NOTICE_MILLIS = 900L

/** Text of the toggle notice for the state Waypoint has just switched to. */
internal fun toggleNotice(enabled: Boolean): String = if (enabled) "waipoint on" else "waipoint off"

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
 * This is the debug implementation. Depend on `waipoint-android-noop` for release
 * builds so the whole mechanism (and your source file names) never ships:
 *
 * ```
 * debugImplementation("io.github.larsien:waipoint-android:0.2.0")
 * releaseImplementation("io.github.larsien:waipoint-android-noop:0.2.0")
 * ```
 *
 * Long-pressing copies the reference immediately; the bubble is only a confirmation.
 * Double-tapping the top-right corner toggles Waypoint on and off.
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
    // back with a null location and no reference can ever be resolved. It must be
    // called exactly once (hence `remember`): re-invoking it on later recompositions
    // strips the retained source info from any content that did not itself recompose,
    // so long presses would resolve nothing after the first recomposition (e.g. once
    // a bubble has shown or the corner toggle has fired).
    val composer = currentComposer
    remember { composer.collectParameterInformation() }
    val tables = remember { newInspectionTables() }
    tables.add(composer.compositionData)

    val density = LocalDensity.current
    var enabled by remember { mutableStateOf(true) }
    var target by remember { mutableStateOf<WaypointTarget?>(null) }
    var coordinates by remember { mutableStateOf<LayoutCoordinates?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var noticeToken by remember { mutableIntStateOf(0) }

    val cornerPx = with(density) { CORNER_TOGGLE_DP.dp.toPx() }
    // Read inside the (long-lived) pointer handler so it always sees the current
    // value. The long-press modifier stays attached across toggles -- removing and
    // re-adding it from the modifier chain drops the freshly-added pointer input's
    // events, which loses the tap that re-enables detection.
    val enabledState = rememberUpdatedState(enabled)

    // Re-armed on every toggle (noticeToken changes even when the text repeats).
    LaunchedEffect(noticeToken) {
        if (notice != null) {
            delay(NOTICE_MILLIS)
            notice = null
        }
    }

    Box(
        modifier = Modifier
            .onGloballyPositioned { coordinates = it }
            .waypointLongPress(LONG_PRESS_MILLIS) { offset ->
                // Disabled: skip the whole hit test, including the costly asTree().
                if (!enabledState.value) return@waypointLongPress
                val root = coordinates ?: return@waypointLongPress
                if (!root.isAttached) return@waypointLongPress
                val inWindow = root.localToWindow(offset)
                // asTree() walks the whole slot table and can take hundreds of
                // milliseconds, so it runs here -- once per long press -- and never
                // as part of composition.
                findTargetAt(tables, inWindow)?.let { target = it }
            }
            .waypointCornerDoubleTap(cornerPx) {
                enabled = !enabled
                if (!enabled) target = null
                notice = toggleNotice(enabled)
                noticeToken++
            },
        // Keep layout identical to an un-wrapped app: without this, children would
        // be measured with min constraints of 0 instead of the incoming ones.
        propagateMinConstraints = true,
    ) {
        CompositionLocalProvider(LocalInspectionTables provides tables) {
            content()
        }

        if (enabled) {
            target?.let { current ->
                WaypointBubble(
                    target = current,
                    rootCoordinates = coordinates,
                    onDismiss = { target = null },
                )
            }
        }

        notice?.let { WaypointNotice(it) }
    }
}
