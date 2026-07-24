package dev.waipoint.android

import androidx.compose.runtime.Composable

/**
 * No-op implementation of [dev.waipoint.android.Waypoint], API-identical to the real
 * one but doing nothing beyond composing [content].
 *
 * Pair it with the real artifact so no Waypoint code -- and no source file name --
 * ever reaches a release build:
 *
 * ```
 * debugImplementation("io.github.larsien:waipoint-android:0.2.0")
 * releaseImplementation("io.github.larsien:waipoint-android-noop:0.2.0")
 * ```
 */
@Composable
public fun Waypoint(content: @Composable () -> Unit) {
    content()
}
