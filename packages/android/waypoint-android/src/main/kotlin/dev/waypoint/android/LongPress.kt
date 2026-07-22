package dev.waypoint.android

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput

/**
 * Reports a press held for [timeoutMillis] without moving, **without ever consuming
 * the event**: everything is observed on [PointerEventPass.Initial] and passed on
 * untouched, so the buttons and lists underneath still see the full gesture. That
 * also means a long press on a button still triggers that button's click on release
 * -- Waypoint copies only when its bubble is tapped, never by hijacking your app.
 *
 * [onLongPress] receives the press position, local to this modifier.
 */
internal fun Modifier.waypointLongPress(
    timeoutMillis: Long,
    onLongPress: (Offset) -> Unit,
): Modifier = pointerInput(timeoutMillis) {
    awaitEachGesture {
        // requireUnconsumed = false: a child handling the press must not hide it.
        val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
        val settled = withTimeoutOrNull(timeoutMillis) {
            while (true) {
                val event = awaitPointerEvent(PointerEventPass.Initial)
                // A second finger means pinch/zoom, not a long press.
                if (event.changes.size > 1) break
                val change = event.changes.firstOrNull { it.id == down.id } ?: break
                if (!change.pressed) break
                if ((change.position - down.position).getDistance() > viewConfiguration.touchSlop) break
            }
        }
        // withTimeoutOrNull returns null only if the loop never broke, i.e. the
        // finger stayed down and still for the whole timeout.
        if (settled == null) onLongPress(down.position)
    }
}
