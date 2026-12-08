#!/usr/bin/env node
/**
 * Wrapper around expo-modules-autolinking `react-native-config`.
 *
 * Expo's package react-native.config.js fails to load under
 * expo-modules-autolinking (require-from-string can't resolve
 * expo-modules-autolinking/exports), so packageImportPath falls back to the
 * Android namespace `expo.core`. The real class lives in `expo.modules`.
 *
 * This script runs the stock command and corrects that one import.
 */
const { spawnSync } = require("child_process");
const path = require("path");

const mobileRoot = path.resolve(__dirname, "..");
const expoPkg = require.resolve("expo/package.json", { paths: [mobileRoot] });
const autolinking = require.resolve("expo-modules-autolinking", {
  paths: [expoPkg],
});

const result = spawnSync(
  process.execPath,
  [
    "--no-warnings",
    "--eval",
    `require(${JSON.stringify(autolinking)})(process.argv.slice(1))`,
    "react-native-config",
    "--json",
    "--platform",
    "android",
  ],
  {
    cwd: mobileRoot,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  }
);

if (result.status !== 0) {
  process.stderr.write(result.stderr || result.stdout || "autolinking failed\n");
  process.exit(result.status || 1);
}

let config;
try {
  config = JSON.parse(result.stdout);
} catch (err) {
  process.stderr.write(`Failed to parse autolinking JSON: ${err.message}\n`);
  process.stderr.write(result.stdout.slice(0, 500));
  process.exit(1);
}

const expoAndroid = config?.dependencies?.expo?.platforms?.android;
if (expoAndroid) {
  expoAndroid.packageImportPath = "import expo.modules.ExpoModulesPackage;";
  expoAndroid.packageInstance = "new ExpoModulesPackage()";
}

process.stdout.write(JSON.stringify(config));
