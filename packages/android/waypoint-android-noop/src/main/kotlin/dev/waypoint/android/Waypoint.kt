package dev.waypoint.android

import androidx.compose.runtime.Composable

/**
 * No-op implementation of [dev.waypoint.android.Waypoint], API-identical to the real
 * one but doing nothing beyond composing [content].
 *
 * Pair it with the real artifact so no Waypoint code -- and no source file name --
 * ever reaches a release build:
 *
 * ```
 * debugImplementation("dev.waypoint:waypoint-android:0.1.0")
 * releaseImplementation("dev.waypoint:waypoint-android-noop:0.1.0")
 * ```
 */
@Composable
public fun Waypoint(content: @Composable () -> Unit) {
    content()
}
