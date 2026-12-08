/**
 * Project-level RN autolinking overrides.
 *
 * Expo's own react-native.config.js sets
 *   packageImportPath: 'import expo.modules.ExpoModulesPackage;'
 * but expo-modules-autolinking loads that file via require-from-string with a
 * mocked module path, so `require('expo-modules-autolinking/exports')` fails and
 * the config is discarded. Autolinking then falls back to the Android library
 * namespace `expo.core` → `import expo.core.ExpoModulesPackage` which does not
 * exist (real class is expo.modules.ExpoModulesPackage).
 *
 * This project config is loaded from the app root and merges onto the dependency,
 * restoring the correct import without patching node_modules.
 */
module.exports = {
  dependencies: {
    expo: {
      platforms: {
        android: {
          packageImportPath: "import expo.modules.ExpoModulesPackage;",
          packageInstance: "new ExpoModulesPackage()",
        },
      },
    },
  },
};
