# Bobal Android APK

The APK file `bobal.apk` in this directory is the Bobal Android app for soft-launch distribution.

**Status:** `bobal.apk` is **not committed to git** (GitHub rejects files over 100 MB; path is gitignored via `*.apk`). On every `main` deploy, GitHub Actions job `build-apk` runs `assembleDebug`, uploads the artifact, and the `deploy` job rsyncs it to `apps/web/public/downloads/bobal.apk` on the VPS before `next build`.

## Download link

The web footer links to `/downloads/bobal.apk` — a stable path that never changes. After a successful Deploy workflow, that file is present on the web host.

## Prerequisites

| Requirement | Notes |
|---|---|
| **JDK 11+** (JDK 17 recommended) | **Required.** Gradle 8.x / Expo SDK 52 will fail on Java 8. |
| Android SDK | Usually at `%LOCALAPPDATA%\Android\Sdk` |
| `EXPO_PUBLIC_API_URL` | Set before prebuild/build so the APK talks to the right API |

### Force JDK 17 on this machine (Windows)

System `JAVA_HOME` may still point at JDK 8 (`C:\Program Files\Java\jdk1.8.0_202`). Override it in the shell before Gradle:

```powershell
$env:JAVA_HOME = 'C:\Program Files\jdk-17'
$env:Path = "$env:JAVA_HOME\bin;" + ($env:Path -replace [regex]::Escape('C:\Program Files\Java\jdk1.8.0_202\bin;'),'')
java -version   # should report OpenJDK 17
```

Do **not** run concurrent `gradlew --stop` / `assembleDebug` in other terminals — that kills the daemon mid-build.

## Building the APK yourself

If the APK is not present (e.g. after a fresh clone), run these commands:

```powershell
# 0. Force JDK 17 (see Prerequisites)
$env:JAVA_HOME = 'C:\Program Files\jdk-17'
$env:Path = "$env:JAVA_HOME\bin;" + ($env:Path -replace [regex]::Escape('C:\Program Files\Java\jdk1.8.0_202\bin;'),'')

# 1. Set the production API URL (edit as needed)
# Either set it in apps/mobile/.env:
#   EXPO_PUBLIC_API_URL=https://your-production-api.com/api/v1
# Or set it as an environment variable before building.
# Root .env currently has EXPO_PUBLIC_API_URL=http://localhost:3001/api/v1 (local only).

# 2. Generate the native Android project (skip if android/ already exists)
cd apps/mobile
npx expo prebuild --platform android --clean

# 3. Build the debug APK (one shell only — no parallel --stop)
# assembleDebug embeds the JS bundle. apps/mobile/android/app/build.gradle sets
# debuggableVariants = [], so Gradle runs Expo `export:embed` and packages
# assets/index.android.bundle. The installed app loads that file without Metro.
cd android
.\gradlew.bat assembleDebug --no-daemon

# 4. Copy the APK to the web public folder
Copy-Item "app\build\outputs\apk\debug\app-debug.apk" "..\..\web\public\downloads\bobal.apk" -Force
```

## Environment variables required

| Variable | Purpose | Example |
|---|---|---|
| `JAVA_HOME` | Must be JDK 11+ (use `C:\Program Files\jdk-17` here) | `C:\Program Files\jdk-17` |
| `EXPO_PUBLIC_API_URL` | Base URL for the Bobal API | `https://api.bobal.in/api/v1` |
| `ANDROID_HOME` / `ANDROID_SDK_ROOT` | Android SDK path (optional if `local.properties` has `sdk.dir`) | `%LOCALAPPDATA%\Android\Sdk` |

**Before distributing the APK, update `EXPO_PUBLIC_API_URL` to your production/staging URL** (not localhost).

## Release APK (signed)

For a production-signed release APK, you will also need:
- A keystore file
- `KEYSTORE_PATH`, `KEY_ALIAS`, `KEY_PASSWORD`, `STORE_PASSWORD` env vars
- Run `.\gradlew.bat assembleRelease` instead of `assembleDebug`

## Known build issue — ExpoModulesPackage import (fixed)

`expo-modules-autolinking` loads each package's `react-native.config.js` via
`require-from-string`. Expo's config requires `expo-modules-autolinking/exports`,
which fails in that mocked context, so the correct
`import expo.modules.ExpoModulesPackage` is dropped. Autolinking then falls back
to the Android library namespace `expo.core` → a class that does not exist.

**Fix (already in repo):**

1. `apps/mobile/react-native.config.js` — project-level override of `packageImportPath`
2. `apps/mobile/scripts/rn-autolink-android.js` — wrapper that patches Expo's
   autolinking JSON (needed because Expo's own `settings.gradle` path does not
   merge the project `react-native.config.js` override)
3. `apps/mobile/android/settings.gradle` — invokes the wrapper instead of raw
   `expo-modules-autolinking`

After `expo prebuild --clean`, re-point `settings.gradle` at
`../scripts/rn-autolink-android.js` (prebuild resets that file).

Do **not** hand-edit generated `PackageList.java` — it is regenerated every Gradle configure.

Avoid `npx expo prebuild --platform android --clean` while any process holds
`apps/mobile/android` (Windows `EBUSY`); prefer `assembleDebug` alone when
`android/` already exists.

Until `bobal.apk` exists here, the footer download link will 404.

## Notes

- Android package ID: `com.bobal.app`
- Expo SDK: ~52.0.28
- React Native: 0.76.9
- No EAS cloud publish for v1; no Play Store link yet
