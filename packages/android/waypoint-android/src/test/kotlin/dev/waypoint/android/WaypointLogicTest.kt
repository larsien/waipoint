package dev.waypoint.android

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WaypointLogicTest {

    @Test
    fun `reference uses the composable name when present`() {
        assertEquals(
            "Button @ LoginScreen.kt:42",
            formatReference("Button", "LoginScreen.kt", 42),
        )
    }

    @Test
    fun `reference falls back to the file name`() {
        assertEquals(
            "LoginScreen @ LoginScreen.kt:42",
            formatReference(null, "LoginScreen.kt", 42),
        )
        assertEquals(
            "LoginScreen @ LoginScreen.kt:42",
            formatReference("  ", "LoginScreen.kt", 42),
        )
    }

    @Test
    fun `framework packages are recognised, application packages are not`() {
        assertTrue(isSystemPackage(packageNameHash("androidx.compose.material3")))
        assertTrue(isSystemPackage(packageNameHash("androidx.compose.foundation.layout")))
        assertTrue(isSystemPackage(packageNameHash("dev.waypoint.android")))
        assertTrue(isSystemPackage(-1))
        assertFalse(isSystemPackage(packageNameHash("com.example.app.ui")))
    }

    @Test
    fun `bubble sits above the target when there is room`() {
        val offset = bubbleOffset(
            bounds = IntRect(left = 40, top = 300, right = 240, bottom = 380),
            bubble = IntSize(width = 220, height = 40),
            overlay = IntSize(width = 1080, height = 1920),
            gap = 8,
        )
        assertEquals(IntOffset(40, 300 - 40 - 8), offset)
    }

    @Test
    fun `bubble flips below the target when it would leave the top edge`() {
        val offset = bubbleOffset(
            bounds = IntRect(left = 0, top = 10, right = 200, bottom = 90),
            bubble = IntSize(width = 220, height = 40),
            overlay = IntSize(width = 1080, height = 1920),
            gap = 8,
        )
        assertEquals(IntOffset(0, 98), offset)
    }

    @Test
    fun `bubble stays inside the overlay on both axes`() {
        val offset = bubbleOffset(
            bounds = IntRect(left = 1000, top = 10, right = 1080, bottom = 90),
            bubble = IntSize(width = 220, height = 40),
            overlay = IntSize(width = 1080, height = 120),
            gap = 8,
        )
        // Clamped horizontally, and the below-placement clamped to the bottom edge.
        assertEquals(IntOffset(1080 - 220, 120 - 40), offset)
    }

    @Test
    fun `corner detection accepts the top-right square only`() {
        val width = 1080
        val corner = 160f

        // Inside the top-right square.
        assertTrue(isInTopRightCorner(Offset(1080f, 0f), width, corner))
        assertTrue(isInTopRightCorner(Offset(width - corner, corner), width, corner))
        assertTrue(isInTopRightCorner(Offset(1000f, 40f), width, corner))

        // Too far left, too far down, or the opposite corner.
        assertFalse(isInTopRightCorner(Offset(width - corner - 1f, 40f), width, corner))
        assertFalse(isInTopRightCorner(Offset(1050f, corner + 1f), width, corner))
        assertFalse(isInTopRightCorner(Offset(0f, 0f), width, corner))
    }

    @Test
    fun `toggle notice text reflects the resulting state`() {
        assertEquals("waypoint on", toggleNotice(enabled = true))
        assertEquals("waypoint off", toggleNotice(enabled = false))
    }
}
