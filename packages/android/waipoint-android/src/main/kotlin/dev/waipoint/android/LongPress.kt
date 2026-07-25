package dev.waipoint.android

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.pointerInput

/**
 * Reports a press held for [timeoutMillis] without moving, **without ever consuming
 * the event**: everything is observed on [PointerEventPass.Initial] and passed on
 * untouched, so the buttons and lists underneath still see the full gesture. That
 * also means a long press on a button still triggers that button's click on release
 * -- Waipoint copies only when its bubble is tapped, never by hijacking your app.
 *
 * [onLongPress] receives the press position, local to this modifier.
 */
internal fun Modifier.waipointLongPress(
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

/** True when [position] falls inside the top-right square of side [cornerPx]. */
internal fun isInTopRightCorner(position: Offset, width: Int, cornerPx: Float): Boolean =
    position.x >= width - cornerPx && position.y <= cornerPx

/**
 * Reports a double tap inside the top-right [cornerSizePx]-square, used to toggle
 * Waipoint on and off. Like [waipointLongPress] it only ever *observes*
 * ([PointerEventPass.Initial], nothing consumed), so a single tap in the corner
 * still reaches the app underneath — this deliberately does not use
 * `detectTapGestures(onDoubleTap = ...)`, which claims the events.
 *
 * The two taps must both land in the corner and the second must begin within
 * [doubleTapTimeoutMillis] of the first lifting.
 */
internal fun Modifier.waipointCornerDoubleTap(
    cornerSizePx: Float,
    doubleTapTimeoutMillis: Long = 300L,
    onDoubleTap: () -> Unit,
): Modifier = pointerInput(cornerSizePx) {
    awaitEachGesture {
        val first = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
        // Anything outside the corner is none of our business: leave it for the app.
        if (!isInTopRightCorner(first.position, size.width, cornerSizePx)) {
            return@awaitEachGesture
        }
        if (!awaitTapRelease(first)) return@awaitEachGesture

        val second = withTimeoutOrNull(doubleTapTimeoutMillis) {
            awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
        } ?: return@awaitEachGesture
        if (!isInTopRightCorner(second.position, size.width, cornerSizePx)) {
            return@awaitEachGesture
        }
        if (awaitTapRelease(second)) onDoubleTap()
    }
}

/**
 * Waits for [down] to lift as a tap. Returns true if the pointer was released within
 * touch slop, false if it moved too far (a drag) or the gesture was cancelled.
 */
private suspend fun AwaitPointerEventScope.awaitTapRelease(down: PointerInputChange): Boolean {
    while (true) {
        val event = awaitPointerEvent(PointerEventPass.Initial)
        val change = event.changes.firstOrNull { it.id == down.id } ?: return false
        if ((change.position - down.position).getDistance() > viewConfiguration.touchSlop) {
            return false
        }
        if (!change.pressed) return true
    }
}
