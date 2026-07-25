package dev.waipoint.androidtest

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.doubleClick
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import dev.waipoint.android.Waipoint
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

/**
 * End-to-end checks of the mechanism that cannot be unit tested: composition data has
 * to reach the inspection tables, `asTree()` has to expose a source location for it,
 * the hit test has to land on application code, the copy has to happen on the long
 * press itself, and the corner toggle has to gate detection — all without consuming
 * the app's own gestures.
 */
class WaipointHitTestTest {

    @get:Rule
    val rule = createComposeRule()

    @Test
    fun longPressResolvesTheComposableToThisSourceFile() {
        rule.setContent {
            Waipoint {
                Column(modifier = Modifier.fillMaxSize()) {
                    TargetBox()
                }
            }
        }

        rule.onNodeWithTag("target").performTouchInput { longClick() }
        rule.waitForIdle()

        val reference = rule.onNodeWithText("@", substring = true)
            .fetchSemanticsNode()
            .config[SemanticsProperties.Text]
            .first()
            .text

        // e.g. "TargetBox @ WaipointHitTestTest.kt:74"
        assertTrue(
            "unexpected reference: $reference",
            Regex("""^\w+ @ WaipointHitTestTest\.kt:\d+$""").matches(reference),
        )
    }

    @Test
    fun longPressCopiesImmediatelyWithoutTappingTheBubble() {
        rule.setContent {
            Waipoint {
                Column(modifier = Modifier.fillMaxSize()) {
                    TargetBox()
                }
            }
        }

        rule.onNodeWithTag("target").performTouchInput { longClick() }
        rule.waitForIdle()

        // The reference is shown and "✓ Copied" appears on its own — no bubble tap.
        rule.onNodeWithText("@", substring = true).assertExists()
        rule.onNodeWithText("Copied", substring = true).assertExists()
    }

    @Test
    fun cornerDoubleTapTogglesDetectionOff() {
        rule.setContent {
            Waipoint {
                Column(modifier = Modifier.fillMaxSize()) {
                    TargetBox()
                }
            }
        }

        // Double-tap the top-right corner to disable Waipoint.
        rule.onRoot().performTouchInput { doubleClick(Offset(width - 8f, 8f)) }
        rule.waitForIdle()

        // A long press no longer produces a bubble while disabled.
        rule.onNodeWithTag("target").performTouchInput { longClick() }
        rule.waitForIdle()
        rule.onNodeWithText("@", substring = true).assertDoesNotExist()

        // Double-tapping the corner again re-enables it.
        rule.onRoot().performTouchInput { doubleClick(Offset(width - 8f, 8f)) }
        rule.waitForIdle()
        rule.onNodeWithTag("target").performTouchInput { longClick() }
        rule.waitForIdle()
        rule.onNodeWithText("@", substring = true).assertExists()
    }
}

@Composable
private fun TargetBox() {
    Box(
        modifier = Modifier
            .testTag("target")
            .size(200.dp)
            .background(Color.Cyan),
    ) {
        BasicText("target")
    }
}
