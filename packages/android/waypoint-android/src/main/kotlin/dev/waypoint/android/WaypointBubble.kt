package dev.waypoint.android

import android.content.ClipData
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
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
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

/** How long "Copied" stays on screen before the bubble disappears. */
private const val COPIED_MILLIS = 1400L

private val AccentColor = Color(0xFF7C5CFF)
private val BubbleColor = Color(0xF01B1B23)
private val TextColor = Color(0xFFF5F5F7)

/**
 * The overlay drawn on top of the app once a composable has been picked: an outline
 * around it plus a tappable bubble showing the reference. Tapping the bubble copies,
 * tapping anywhere else dismisses.
 */
@Composable
internal fun WaypointBubble(
    target: WaypointTarget,
    rootCoordinates: LayoutCoordinates?,
    onDismiss: () -> Unit,
) {
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    val density = LocalDensity.current
    var copied by remember(target) { mutableStateOf(false) }
    var bubbleSize by remember(target) { mutableStateOf(IntSize.Zero) }
    var overlaySize by remember { mutableStateOf(IntSize.Zero) }

    // Group boxes are in window coordinates; the overlay draws in its own.
    val bounds = remember(target, rootCoordinates) {
        rootCoordinates
            ?.takeIf { it.isAttached }
            ?.let { toLocalBounds(it, target.bounds) }
            ?: target.bounds
    }
    val gap = with(density) { 8.dp.roundToPx() }

    LaunchedEffect(copied) {
        if (copied) {
            delay(COPIED_MILLIS)
            onDismiss()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .onSizeChanged { overlaySize = it }
            .pointerInput(target) { detectTapGestures { onDismiss() } },
    ) {
        Box(
            modifier = Modifier
                .offset { IntOffset(bounds.left, bounds.top) }
                .size(
                    width = with(density) { bounds.width.toDp() },
                    height = with(density) { bounds.height.toDp() },
                )
                .border(1.5.dp, AccentColor, RoundedCornerShape(3.dp)),
        )

        Box(
            modifier = Modifier
                // Hide the first frame, laid out before the bubble's size is known.
                .alpha(if (bubbleSize == IntSize.Zero) 0f else 1f)
                .offset { bubbleOffset(bounds, bubbleSize, overlaySize, gap) }
                .onSizeChanged { bubbleSize = it }
                .background(BubbleColor, RoundedCornerShape(8.dp))
                .border(1.dp, AccentColor, RoundedCornerShape(8.dp))
                .pointerInput(target) {
                    detectTapGestures {
                        scope.launch {
                            clipboard.setClipEntry(
                                ClipEntry(ClipData.newPlainText("Waypoint", target.reference)),
                            )
                            copied = true
                        }
                    }
                }
                .padding(horizontal = 10.dp, vertical = 7.dp),
        ) {
            BasicText(
                text = if (copied) "✓ Copied" else target.reference,
                style = TextStyle(
                    color = TextColor,
                    fontSize = 13.sp,
                    fontFamily = FontFamily.Monospace,
                ),
            )
        }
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
