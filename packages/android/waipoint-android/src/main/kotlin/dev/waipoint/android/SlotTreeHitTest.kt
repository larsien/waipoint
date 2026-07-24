@file:OptIn(UiToolingDataApi::class)

package dev.waipoint.android

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.tooling.CompositionData
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.tooling.data.Group
import androidx.compose.ui.tooling.data.UiToolingDataApi
import androidx.compose.ui.tooling.data.asTree
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import java.util.Collections
import java.util.WeakHashMap
import kotlin.math.abs
import kotlin.math.roundToInt

/** A composable found under the user's finger, plus the reference to copy for it. */
@Immutable
internal data class WaypointTarget(
    /** `Name @ File.kt:42` -- the single line that gets copied. */
    val reference: String,
    /** Bounds of the composable, in window coordinates. */
    val bounds: IntRect,
)

/**
 * The set handed to `LocalInspectionTables`. Compose adds one [CompositionData] per
 * composition (the root one is added by [Waypoint]; sub-compositions -- `Popup`,
 * `Dialog`, `SubcomposeLayout` -- add themselves when they read the composition
 * local). Weak keys so a disposed sub-composition does not leak.
 */
internal fun newInspectionTables(): MutableSet<CompositionData> =
    Collections.newSetFromMap(WeakHashMap())

/**
 * Converts every recorded composition to a [Group] tree and returns the deepest
 * group that both contains [positionInWindow] and was called from application code.
 *
 * Returns `null` when nothing matches, e.g. when the press landed on a part of the
 * UI that only framework composables cover.
 */
internal fun findTargetAt(
    tables: Set<CompositionData>,
    positionInWindow: Offset,
): WaypointTarget? {
    val point = IntOffset(positionInWindow.x.roundToInt(), positionInWindow.y.roundToInt())
    var best: WaypointCandidate? = null
    // Copy first: asTree() is slow enough that a sub-composition could be disposed
    // (and removed from the weak set) while we iterate.
    for (table in tables.toList()) {
        val tree = table.asTree()
        best = collectDeepest(tree, point, depth = 0, best = best)
    }
    val candidate = best ?: return null
    return WaypointTarget(
        reference = formatReference(candidate.name, candidate.fileName, candidate.lineNumber),
        bounds = candidate.bounds,
    )
}

/** A group that is a valid waypoint: it has a source location in application code. */
internal data class WaypointCandidate(
    val depth: Int,
    val name: String?,
    val fileName: String,
    val lineNumber: Int,
    val bounds: IntRect,
)

private fun collectDeepest(
    group: Group,
    point: IntOffset,
    depth: Int,
    best: WaypointCandidate?,
): WaypointCandidate? {
    val box = group.box
    // A group's box is the union of its children's layout bounds, so a box that does
    // not contain the point cannot have a descendant that does. An empty box means
    // "no layout information here", which is not a reason to stop descending.
    val hasBounds = box.width > 0 && box.height > 0
    if (hasBounds && !box.contains(point)) return best

    var result = best
    if (hasBounds) {
        val location = group.location
        val fileName = location?.sourceFile
        // `location` describes where this group was *called from*, so its packageHash
        // is the caller's package: filtering it keeps calls made by application code
        // and drops the framework internals underneath them.
        if (
            fileName != null &&
            location.lineNumber > 0 &&
            !isSystemPackage(location.packageHash) &&
            (result == null || depth > result.depth)
        ) {
            result = WaypointCandidate(
                depth = depth,
                name = group.name,
                fileName = fileName,
                lineNumber = location.lineNumber,
                bounds = box,
            )
        }
    }

    for (child in group.children) {
        result = collectDeepest(child, point, depth + 1, result)
    }
    return result
}

/** Builds the payload: `Name @ File.kt:42`. */
internal fun formatReference(name: String?, fileName: String, lineNumber: Int): String {
    val label = name?.takeIf { it.isNotBlank() } ?: fileName.substringBeforeLast('.')
    return "$label @ $fileName:$lineNumber"
}

/**
 * Compose only stores a hash of the package name in the slot table, never the name
 * itself, so framework code can only be recognised by hashing the packages we know
 * about. Same function and same approach the Layout Inspector uses.
 */
internal fun packageNameHash(packageName: String): Int =
    packageName.fold(0) { hash, char -> hash * 31 + char.code }

/**
 * Compared on absolute values: the hash travels through the source information
 * string as an unsigned base-36 number, so a package whose hash is negative comes
 * back positive (`androidx.compose.ui.layout` hashes to -484791389 and is reported
 * as 484791389).
 */
internal fun isSystemPackage(packageHash: Int): Boolean =
    packageHash == -1 || abs(packageHash) in systemPackageHashes

private val systemPackageHashes: Set<Int> by lazy {
    setOf(
        // Waypoint itself: `content()` is called from Waypoint.kt.
        "dev.waipoint.android",
        "androidx.compose.animation",
        "androidx.compose.animation.core",
        "androidx.compose.foundation",
        "androidx.compose.foundation.gestures",
        "androidx.compose.foundation.interaction",
        "androidx.compose.foundation.layout",
        "androidx.compose.foundation.lazy",
        "androidx.compose.foundation.lazy.grid",
        "androidx.compose.foundation.lazy.layout",
        "androidx.compose.foundation.lazy.staggeredgrid",
        "androidx.compose.foundation.pager",
        "androidx.compose.foundation.relocation",
        "androidx.compose.foundation.selection",
        "androidx.compose.foundation.shape",
        "androidx.compose.foundation.text",
        "androidx.compose.foundation.text.input",
        "androidx.compose.foundation.text.selection",
        "androidx.compose.material",
        "androidx.compose.material.internal",
        "androidx.compose.material.pullrefresh",
        "androidx.compose.material.ripple",
        "androidx.compose.material3",
        "androidx.compose.material3.adaptive",
        "androidx.compose.material3.carousel",
        "androidx.compose.material3.internal",
        "androidx.compose.material3.pulltorefresh",
        "androidx.compose.runtime",
        "androidx.compose.runtime.saveable",
        "androidx.compose.ui",
        "androidx.compose.ui.draw",
        "androidx.compose.ui.graphics",
        "androidx.compose.ui.layout",
        "androidx.compose.ui.platform",
        "androidx.compose.ui.semantics",
        "androidx.compose.ui.tooling",
        "androidx.compose.ui.viewinterop",
        "androidx.compose.ui.window",
        "androidx.activity.compose",
        "androidx.lifecycle.compose",
        "androidx.lifecycle.viewmodel.compose",
        "androidx.navigation.compose",
        "androidx.paging.compose",
        "androidx.wear.compose.foundation",
        "androidx.wear.compose.material",
        "androidx.wear.compose.navigation",
    ).mapTo(mutableSetOf()) { abs(packageNameHash(it)) }
}
