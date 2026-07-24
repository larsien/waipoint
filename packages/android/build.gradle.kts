import com.vanniktech.maven.publish.MavenPublishBaseExtension

plugins {
    id("com.android.application") version "8.12.1" apply false
    id("com.android.library") version "8.12.1" apply false
    id("org.jetbrains.kotlin.android") version "2.2.10" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.2.10" apply false
    id("com.vanniktech.maven.publish") version "0.34.0" apply false
}

// Both published modules share everything but the artifact id, so the POM lives
// here instead of being copy-pasted into each build file. The example app never
// applies the publish plugin, so it is skipped automatically.
subprojects {
    plugins.withId("com.vanniktech.maven.publish") {
        extensions.configure<MavenPublishBaseExtension> {
            publishToMavenCentral()
            // Maven Central requires signatures, but a developer running
            // publishToMavenLocal has no key — only sign when one is configured.
            if (project.hasProperty("signingInMemoryKey") || project.hasProperty("signing.keyId")) {
                signAllPublications()
            }
            coordinates(
                project.property("GROUP").toString(),
                project.name,
                project.property("VERSION_NAME").toString(),
            )
            pom {
                name.set(project.name)
                description.set(
                    "Point at a Compose UI element, copy `Name @ file:line`, " +
                        "paste the reference straight into your AI coding agent.",
                )
                url.set("https://github.com/larsien/waipoint")
                licenses {
                    license {
                        name.set("MIT License")
                        url.set("https://github.com/larsien/waipoint/blob/main/LICENSE")
                    }
                }
                developers {
                    developer {
                        id.set("larsien")
                        name.set("larsien")
                        url.set("https://github.com/larsien")
                    }
                }
                scm {
                    url.set("https://github.com/larsien/waipoint")
                    connection.set("scm:git:git://github.com/larsien/waipoint.git")
                    developerConnection.set("scm:git:ssh://git@github.com/larsien/waipoint.git")
                }
            }
        }
    }
}
