// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

// Top-level build file where you can add configuration options common to all sub-projects/modules.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.android.library) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.google.devtools.ksp) apply false
    alias(libs.plugins.jetbrains.kotlin.plugin.serialization) apply false
    alias(libs.plugins.hilt) apply false
    alias(libs.plugins.room) apply false
    alias(libs.plugins.google.services) apply false
    id("androidx.baselineprofile") version "1.4.1" apply false
}

// ── Third-party license inventory ─────────────────────────────────────────────
// Gradle 9 refuses to resolve another project's configuration, so every module
// resolves its own runtime classpath into a fragment; the root task merges the
// fragments, writes THIRD_PARTY_NOTICES.md, and fails the build on a copyleft
// or unknown license. License metadata comes from each module's POM, fetched
// through Gradle's artifact cache, so the task also runs offline.

fun Project.registerLicenseFragment() {
    val fragmentDir = layout.buildDirectory.dir("license-fragments")
    val projectConfigurations = configurations
    tasks.register("collectRuntimeLicenses") {
        group = "verification"
        description = "Writes this module's resolved runtime dependencies with their licenses."
        notCompatibleWithConfigurationCache("Resolves the runtime classpath")
        outputs.dir(fragmentDir)

        doLast {
            val cfg = projectConfigurations.findByName("releaseRuntimeClasspath")
                ?: projectConfigurations.findByName("runtimeClasspath")
            if (cfg == null || !cfg.isCanBeResolved) return@doLast
            runCatching { cfg.resolve() }

            val ids = cfg.incoming.resolutionResult.allComponents
                .map { it.id }
                .filterIsInstance<org.gradle.api.artifacts.component.ModuleComponentIdentifier>()
                .distinct()

            val coordinates = ids.associateBy { "${it.group}:${it.module}:${it.version}" }
            val cacheRoot = File(gradle.gradleUserHomeDir, "caches/modules-2/files-2.1")

            fun pomFileOf(group: String, module: String, version: String): File? =
                File(cacheRoot, "$group/$module/$version").walkTopDown()
                    .firstOrNull { it.isFile && it.name == "$module-$version.pom" }

            fun elementField(element: org.w3c.dom.Element, tag: String): String {
                val found = element.getElementsByTagName(tag)
                return if (found.length == 0) "" else found.item(0).textContent.trim()
            }

            // A POM may inherit its <licenses> from <parent> (commons-io,
            // slf4j and many others do), so walk up to three parents.
            fun licenseOf(pom: File, depth: Int = 0): Pair<String, String> {
                val doc = javax.xml.parsers.DocumentBuilderFactory.newInstance()
                    .apply { isNamespaceAware = false }
                    .newDocumentBuilder()
                    .parse(pom)
                val nodes = doc.getElementsByTagName("license")
                if (nodes.length > 0) {
                    val element = nodes.item(0) as org.w3c.dom.Element
                    return elementField(element, "name").ifBlank { "UNKNOWN" } to
                        elementField(element, "url")
                }
                if (depth >= 3) return "UNKNOWN" to ""
                val parents = doc.getElementsByTagName("parent")
                if (parents.length == 0) return "UNKNOWN" to ""
                val parent = parents.item(0) as org.w3c.dom.Element
                val parentPom = pomFileOf(
                    elementField(parent, "groupId"),
                    elementField(parent, "artifactId"),
                    elementField(parent, "version")
                ) ?: return "UNKNOWN" to ""
                return licenseOf(parentPom, depth + 1)
            }

            val lines = sortedSetOf<String>()
            coordinates.forEach { (key, id) ->
                var license = "UNKNOWN"
                var url = ""
                val pomFile = pomFileOf(id.group, id.module, id.version)
                if (pomFile != null) {
                    runCatching {
                        val parsed = licenseOf(pomFile)
                        license = parsed.first
                        url = parsed.second
                    }
                }
                lines += "$key|$license|$url"
            }

            val out = fragmentDir.get().file("runtime.txt").asFile
            out.parentFile.mkdirs()
            out.writeText(lines.joinToString("\n"))
        }
    }
}

gradle.projectsEvaluated {
    val modules = allprojects.filter { p ->
        p != rootProject && p.configurations.names.any {
            it == "releaseRuntimeClasspath" || it == "runtimeClasspath"
        }
    }
    val fragmentTasks = modules.map { p ->
        p.registerLicenseFragment()
        p.tasks.named("collectRuntimeLicenses")
    }
    val fragmentFiles = modules.map { p ->
        File(p.layout.buildDirectory.get().asFile, "license-fragments/runtime.txt")
    }

    rootProject.tasks.register("generateLicenseReport") {
        group = "verification"
        description = "Writes THIRD_PARTY_NOTICES.md; fails on GPL/AGPL/LGPL/SSPL/UNKNOWN."
        dependsOn(fragmentTasks)
        notCompatibleWithConfigurationCache("Aggregates fragments from every module")
        val outputFile = rootProject.layout.projectDirectory.file("THIRD_PARTY_NOTICES.md")

        doLast {
            val components = sortedMapOf<String, Pair<String, String>>()
            fragmentFiles.filter { it.isFile }.forEach { file ->
                file.forEachLine { line ->
                    if (line.isNotBlank()) {
                        val parts = line.split('|')
                        val key = parts.getOrElse(0) { "" }
                        val license = parts.getOrElse(1) { "UNKNOWN" }
                        val url = parts.getOrElse(2) { "" }
                        val previous = components[key]
                        if (previous == null || (previous.first == "UNKNOWN" && license != "UNKNOWN")) {
                            components[key] = license to url
                        }
                    }
                }
            }
            if (components.isEmpty()) {
                throw GradleException("No dependencies resolved; run with network or a warm Gradle cache.")
            }

            // A GPL/EPL component with the Classpath Exception is usable as-is.
            val blocked = Regex("(?i)\\b(AGPL|SSPL|GPL|LGPL|Affero)\\b")
            val allowedByException = Regex("(?i)classpath exception")
            val bad = components.filter { (_, v) ->
                val license = v.first
                license == "UNKNOWN" ||
                    (blocked.containsMatchIn(license) && !allowedByException.containsMatchIn(license))
            }

            val text = buildString {
                appendLine("# Third-party notices")
                appendLine()
                appendLine("<!-- SPDX-FileCopyrightText: 2026 AiVance contributors -->")
                appendLine("<!-- SPDX-License-Identifier: Apache-2.0 -->")
                appendLine()
                appendLine("Generated by `./gradlew generateLicenseReport` from the resolved runtime")
                appendLine("classpaths of every module — ${components.size} unique coordinates.")
                appendLine("Do not edit by hand; regenerate after changing dependencies.")
                appendLine()
                appendLine("| Artifact | License | License URL |")
                appendLine("|---|---|---|")
                components.forEach { (key, v) ->
                    appendLine("| `$key` | ${v.first} | ${v.second.ifBlank { "—" }} |")
                }
                appendLine()
                appendLine("## Policy")
                appendLine()
                appendLine("The build fails when a runtime dependency declares GPL, AGPL, LGPL, SSPL")
                appendLine("or no license at all. See `docs/legal/THIRD_PARTY_POLICY.md`.")
            }
            outputFile.asFile.writeText(text)

            if (bad.isNotEmpty()) {
                val detail = bad.entries.joinToString("\n") { "  ${it.key} -> ${it.value.first}" }
                throw GradleException(
                    "Copyleft or unknown-license dependencies (${bad.size}). Record an exception in " +
                        "docs/legal/THIRD_PARTY_POLICY.md before shipping:\n$detail"
                )
            }

            // Minimal CycloneDX 1.5 SBOM, attached to the release by release.yml.
            fun json(value: String) = "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\""
            val sbom = buildString {
                appendLine("{")
                appendLine("  \"bomFormat\": \"CycloneDX\",")
                appendLine("  \"specVersion\": \"1.5\",")
                appendLine("  \"version\": 1,")
                appendLine("  \"metadata\": { \"component\": {")
                appendLine("    \"type\": \"application\",")
                appendLine("    \"name\": \"aivance\",")
                appendLine("    \"licenses\": [ { \"license\": { \"id\": \"Apache-2.0\" } } ]")
                appendLine("  } },")
                appendLine("  \"components\": [")
                components.entries.forEachIndexed { index, (key, v) ->
                    val parts = key.split(':')
                    val comma = if (index == components.size - 1) "" else ","
                    appendLine(
                        "    { \"type\": \"library\", \"group\": ${json(parts.getOrElse(0) { "" })}, " +
                            "\"name\": ${json(parts.getOrElse(1) { key })}, " +
                            "\"version\": ${json(parts.getOrElse(2) { "" })}, " +
                            "\"licenses\": [ { \"license\": { \"name\": ${json(v.first)} } } ] }$comma"
                    )
                }
                appendLine("  ]")
                appendLine("}")
            }
            val sbomFile = layout.projectDirectory.file("build/reports/sbom.json").asFile
            sbomFile.parentFile.mkdirs()
            sbomFile.writeText(sbom)
            logger.lifecycle("Wrote ${sbomFile.path}")
            logger.lifecycle("Wrote ${outputFile.asFile.path} with ${components.size} third-party components")
        }
    }
}
