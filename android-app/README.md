# FrameVault Android (Kotlin + Jetpack Compose + ExoPlayer)

This is the native Android companion project included inside FrameVault's source archive.

## Features Included

- **18+ Age Verification Gate** (`SharedPreferences`, zero database)
- **Independent Website Cards**: Separate **Pornhub** (`PornhubAdapter.kt`) and **XVideos** (`XVideosAdapter.kt`) sections
- **Modular Extraction Engine**: `OkHttp` + `Jsoup` + `UrlGuard` (HTTPS-only allowlists, redirect checks, non-bypass access-gate detection)
- **In-App Video Playback** (`InAppPlayerScreen.kt`):
  - **AndroidX Media3 ExoPlayer** for authorized direct HTTPS streams (`MP4` / `HLS`)
  - **Embedded HTTPS Player (`WebView`)** for official embed frames (`/embed/{vkey}`, `/embedframe/{id}`)
  - **Full-page in-app `WebView`** with isolated `CookieManager` for login, age confirmation, or protected playback — keeps the user inside the app
- **Android DownloadManager** integration for authorized direct HTTPS media URLs

## Build the APK in Android Studio

1. Open the **`android-app/`** folder in **Android Studio** (Ladybug or newer).
2. Let Gradle sync (`compileSdk 35`, Java 17).
3. Connect an Android device or emulator (`minSdk 24`).
4. Click **Run** or generate the APK from the terminal:
   ```bash
   ./gradlew assembleDebug
   ```
   The debug APK is generated at:
   `app/build/outputs/apk/debug/app-debug.apk`
