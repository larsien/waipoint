package dev.waypoint.androidtest

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.click
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import dev.waypoint.android.Waypoint
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

/**
 * End-to-end check of the mechanism that cannot be unit tested: composition data has
 * to reach the inspection tables, `asTree()` has to expose a source location for it,
 * and the hit test has to land on application code rather than on the framework
 * composables underneath it.
 */
class WaypointHitTestTest {

    @get:Rule
    val rule = createComposeRule()

    @Test
    fun longPressResolvesTheComposableToThisSourceFile() {
        rule.setContent {
            Waypoint {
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

        // e.g. "TargetBox @ WaypointHitTestTest.kt:74"
        assertTrue(
            "unexpected reference: $reference",
            Regex("""^\w+ @ WaypointHitTestTest\.kt:\d+$""").matches(reference),
        )
    }

    @Test
    fun bubbleCopiesAndConfirms() {
        rule.setContent {
            Waypoint {
                Column(modifier = Modifier.fillMaxSize()) {
                    TargetBox()
                }
            }
        }

        rule.onNodeWithTag("target").performTouchInput { longClick() }
        rule.waitForIdle()

        rule.onNodeWithText("@", substring = true).performTouchInput { click() }
        rule.waitForIdle()
        rule.onNodeWithText("Copied", substring = true).assertExists()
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
