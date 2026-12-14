/**
 * Keeps native (CMake/ninja) build paths under Windows' 260-character limit.
 *
 * The ninja bundled with CMake 3.22.1 can't open paths over 260 characters and
 * fails with "Filename longer than 260 characters". CMake names each object
 * file after the full source path, so pnpm package paths make them too long.
 *
 * Two settings fix it, for every Android module (on Windows only):
 * 1. Each module's CMake build folder moves to android/.cxx/<module>, a short path.
 * 2. CMAKE_OBJECT_PATH_MAX=240 makes CMake hash long object names.
 *
 * Library modules get this from the root build.gradle. The app module needs it
 * in its own build.gradle: com.facebook.react.rootproject makes the root
 * evaluate :app first, so by the time the root `subprojects` block runs, AGP
 * has locked :app's DSL ("It is too late to set buildStagingDirectory").
 * The app module also compiles every autolinked library's codegen, so it needs
 * the limit as much as the libraries do. Its build folder goes to the drive
 * root (C:/cxx/clinch): inside the project, the folder path alone is ~184
 * characters, too long for CMake to fit a 32-character hash plus file names
 * like RNGestureHandlerDetectorShadowNode.cpp.o under the limit.
 */
const { withProjectBuildGradle, withAppBuildGradle } = require('expo/config-plugins')

const MARKER = '// clinch: short native build paths'

const ROOT_SNIPPET = `
${MARKER} (plugins/with-short-native-paths.js)
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  subprojects { sub ->
    sub.plugins.withId('com.android.library') {
      try {
        sub.android.externalNativeBuild.cmake.buildStagingDirectory = new File(rootProject.projectDir, ".cxx/\${sub.name}")
        sub.android.defaultConfig.externalNativeBuild.cmake.arguments('-DCMAKE_OBJECT_PATH_MAX=240')
      } catch (Exception e) {
        logger.warn("short native paths: skipped \${sub.path}: \${e.message}")
      }
    }
  }
}
`

const APP_SNIPPET = `
    ${MARKER} (plugins/with-short-native-paths.js)
    if (System.getProperty('os.name').toLowerCase().contains('windows')) {
        externalNativeBuild {
            cmake {
                buildStagingDirectory = new File(rootProject.projectDir.toPath().root.toFile(), "cxx/clinch")
            }
        }
        defaultConfig {
            externalNativeBuild {
                cmake {
                    arguments '-DCMAKE_OBJECT_PATH_MAX=240'
                }
            }
        }
    }
`

function withShortNativePaths(config) {
  config = withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.language === 'groovy' && !cfg.modResults.contents.includes(MARKER)) {
      cfg.modResults.contents += ROOT_SNIPPET
    }
    return cfg
  })
  config = withAppBuildGradle(config, (cfg) => {
    const src = cfg.modResults.contents
    if (cfg.modResults.language === 'groovy' && !src.includes(MARKER)) {
      cfg.modResults.contents = src.replace(/^android \{\r?\n/m, (m) => m + APP_SNIPPET)
    }
    return cfg
  })
  return config
}

module.exports = withShortNativePaths
module.exports.ROOT_SNIPPET = ROOT_SNIPPET
module.exports.APP_SNIPPET = APP_SNIPPET
module.exports.MARKER = MARKER
