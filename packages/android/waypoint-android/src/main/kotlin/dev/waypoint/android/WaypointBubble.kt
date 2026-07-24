package dev.waypoint.android

import android.content.ClipData
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

/** How long the "Copied" confirmation stays on screen before it fades out. */
private const val COPIED_MILLIS = 1400L

/** Duration of the fade-out (and the fade-in once the bubble has been measured). */
private const val FADE_MILLIS = 200

private val AccentColor = Color(0xFF7C5CFF)
private val BubbleColor = Color(0xF01B1B23)
private val TextColor = Color(0xFFF5F5F7)
private val CopiedColor = Color(0xFF7EE787)

/**
 * The overlay drawn on top of the app once a composable has been picked: an outline
 * around it plus a bubble showing the reference. The reference is copied to the
 * clipboard **immediately**, so the bubble is only a confirmation — it shows
 * `✓ Copied`, lingers, then fades out on its own. Tapping the bubble does nothing
 * (it just keeps the tap from dismissing); tapping anywhere else dismisses at once.
 */
@Composable
internal fun WaypointBubble(
    target: WaypointTarget,
    rootCoordinates: LayoutCoordinates?,
    onDismiss: () -> Unit,
) {
    val clipboard = LocalClipboard.current
    val density = LocalDensity.current
    var bubbleSize by remember(target) { mutableStateOf(IntSize.Zero) }
    var overlaySize by remember { mutableStateOf(IntSize.Zero) }
    var fading by remember(target) { mutableStateOf(false) }

    // Group boxes are in window coordinates; the overlay draws in its own.
    val bounds = remember(target, rootCoordinates) {
        rootCoordinates
            ?.takeIf { it.isAttached }
            ?.let { toLocalBounds(it, target.bounds) }
            ?: target.bounds
    }
    val gap = with(density) { 8.dp.roundToPx() }

    // Copy the moment the bubble appears for this target — no extra tap needed —
    // then linger and start the fade.
    LaunchedEffect(target) {
        clipboard.setClipEntry(
            ClipEntry(ClipData.newPlainText("Waypoint", target.reference)),
        )
        delay(COPIED_MILLIS)
        fading = true
    }

    val alpha by animateFloatAsState(
        // Hidden until measured (the first frame is laid out before the bubble's size
        // is known), fully shown after, then faded back to 0 before dismissal.
        targetValue = if (fading || bubbleSize == IntSize.Zero) 0f else 1f,
        animationSpec = tween(FADE_MILLIS),
        finishedListener = { if (fading) onDismiss() },
        label = "waypointBubbleAlpha",
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .onSizeChanged { overlaySize = it }
            .pointerInput(target) { detectTapGestures { onDismiss() } },
    ) {
        Box(
            modifier = Modifier
                .alpha(alpha)
                .offset { IntOffset(bounds.left, bounds.top) }
                .size(
                    width = with(density) { bounds.width.toDp() },
                    height = with(density) { bounds.height.toDp() },
                )
                .border(1.5.dp, AccentColor, RoundedCornerShape(3.dp)),
        )

        Box(
            modifier = Modifier
                .alpha(alpha)
                .offset { bubbleOffset(bounds, bubbleSize, overlaySize, gap) }
                .onSizeChanged { bubbleSize = it }
                .background(BubbleColor, RoundedCornerShape(8.dp))
                .border(1.dp, AccentColor, RoundedCornerShape(8.dp))
                // Absorb taps on the bubble so they don't fall through to the dismiss
                // barrier. The copy already happened; this is a no-op.
                .pointerInput(target) { detectTapGestures {} }
                .padding(horizontal = 10.dp, vertical = 7.dp),
        ) {
            Column {
                BasicText(
                    text = target.reference,
                    style = TextStyle(
                        color = TextColor,
                        fontSize = 13.sp,
                        fontFamily = FontFamily.Monospace,
                    ),
                )
                Spacer(Modifier.height(3.dp))
                BasicText(
                    text = "✓ Copied",
                    style = TextStyle(color = CopiedColor, fontSize = 11.sp),
                )
            }
        }
    }
}

/**
 * A brief, self-dismissing toast shown at the top of the screen when the corner
 * toggle flips Waypoint on or off. Rendered inside the overlay's `Box`.
 */
@Composable
internal fun BoxScope.WaypointNotice(text: String) {
    Box(
        modifier = Modifier
            .align(Alignment.TopCenter)
            .padding(top = 24.dp)
            .background(BubbleColor, RoundedCornerShape(8.dp))
            .border(1.dp, AccentColor, RoundedCornerShape(8.dp))
            .padding(horizontal = 12.dp, vertical = 8.dp),
    ) {
        BasicText(
            text = text,
            style = TextStyle(
                color = TextColor,
                fontSize = 13.sp,
                fontFamily = FontFamily.Monospace,
            ),
        )
    }
}

private fun toLocalBounds(coordinates: LayoutCoordinates, windowBounds: IntRect): IntRect {
    val topLeft = coordinates.windowToLocal(
        Offset(windowBounds.left.toFloat(), windowBounds.top.toFloat()),
    )
    return IntRect(
        offset = IntOffset(topLeft.x.roundToInt(), topLeft.y.roundToInt()),
        size = IntSize(windowBounds.width, windowBounds.height),
    )
}

/**
 * Places the bubble just above the outlined composable, flipping below it when there
 * is no room, and keeps it inside the overlay on both axes.
 */
internal fun bubbleOffset(
    bounds: IntRect,
    bubble: IntSize,
    overlay: IntSize,
    gap: Int,
): IntOffset {
    val above = bounds.top - bubble.height - gap
    val y = if (above >= 0) {
        above
    } else {
        (bounds.bottom + gap).coerceAtMost((overlay.height - bubble.height).coerceAtLeast(0))
    }
    val x = bounds.left.coerceIn(0, (overlay.width - bubble.width).coerceAtLeast(0))
    return IntOffset(x, y)
}
