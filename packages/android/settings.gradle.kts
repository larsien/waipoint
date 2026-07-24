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

rootProject.name = "waipoint-android-build"

include(":waipoint-android")
include(":waipoint-android-noop")

// The demo app lives in the monorepo's shared examples/ directory.
include(":example")
project(":example").projectDir = file("../../examples/compose")
