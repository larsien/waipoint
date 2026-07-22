pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "waypoint-android-build"

include(":waypoint-android")
include(":waypoint-android-noop")

// The demo app lives in the monorepo's shared examples/ directory.
include(":example")
project(":example").projectDir = file("../../examples/compose")
