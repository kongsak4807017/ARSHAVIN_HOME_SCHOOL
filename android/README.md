# ARSHAVIN Android app

Android shell for the existing offline learning website, Wordcraft, WORLD, profiles and parent dashboard.
The web repository remains the only source of lesson/game content. Build output copies are generated, never edited.

## Open in Android Studio

Open this `android/` directory. The host uses Java 17 language features and builds on JDK 21.
Pinned build: Android Gradle Plugin 9.0.1, Gradle 9.1.0, compile/target SDK 36, minimum Android 8.0 (API 26).
The scoped CLI helper below downloads official checksum-verified build dependencies; it does not edit global PATH or registry.
If Android Studio asks for a Gradle distribution, choose the local directory `../.android-tools/gradle-9.1.0` (relative to `android/`).
The ignored `local.properties` on this prepared computer points to the project-scoped SDK; other computers can select `../.android-tools/sdk` in Android Studio.

## Command line from the repository root

Prerequisites: Node.js (the repository's supported version), JDK 21, and Python 3.9+ for the final APK/source-hash verifier. This prepared computer has Python 3.12. If Python is not on PATH, set `PYTHON` to its executable path; the verifier uses only Python's standard library.

```sh
node tools/android-build.mjs bootstrap
# Review https://developer.android.com/studio/terms before accepting SDK installation:
node tools/android-build.mjs bootstrap --accept-sdk-license
node tools/android-build.mjs verify
node --test tests/android-assets.test.mjs
node tools/android-verify-apk.mjs
```

The first command prepares Gradle and command-line tools. The second installs SDK platform/build tools only after the explicit flag.
Subsequent builds use the already prepared toolchain:

```sh
node tools/android-build.mjs build
node tools/android-build.mjs test
node tools/android-build.mjs lint
```

- SDK/cache: `.android-tools/` at repository root (ignored by Git).
- Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`.
- JVM results: `android/app/build/reports/tests/testDebugUnitTest/`.
- Lint results: `android/app/build/reports/lint-results-debug.html`.
- Persistent command logs and exit codes: `.android-tools/logs/` (inspect these after a tool timeout before starting another build).
- `android-verify-apk.mjs` checks the APK signature and every packaged source hash; it fails if the APK is stale after further edits.
- Offline asset inventory with SHA-256: `android/app/build/generated/siteAssets/asset-inventory.json`.

The debug APK is a development build signed with the build machine's debug key. It is not a Play Store release.
A release needs the owner's private signing key, version strategy and device acceptance tests; no signing key is committed.

## First use

1. Open the app, select/create a learner profile in the family page.
2. In the Android toolbar, choose **ผู้ปกครอง** and set a separate 6–12 digit native parent PIN.
3. If the device has an Android lock credential, Android asks for it before initial native PIN setup. Device-credential PIN recovery is disabled when this app is Device Owner; keep the separate parent PIN safe.
4. Use the family parent dashboard for learning intervals, question policies, answer history and exports. Game difficulty remains in each game's settings.
5. Native pinning/export actions ask for the native parent PIN again. The web PIN alone cannot approve them.

The small native **ผู้ปกครอง** toolbar remains available if a web dialog or game stops responding. A renderer-crash recovery page can reopen profiles without destroying the native parent controls.
The PIN form scrolls when a landscape screen or keyboard reduces available height. Native dialogs and app backgrounding pause the old in-app timer. The optional managed timer observes device screen use independently of MainActivity.
Native PIN failure delay starts after five failed attempts (30 seconds) and doubles up to 30 minutes.
Ordinary installations can recover a forgotten native PIN with the Android device credential. In Device Owner mode this recovery is disabled because a child may know the everyday screen-unlock PIN. This experimental managed mode has no separate parent recovery code; the adult must retain the parent PIN.

## Two different focus behaviors

| Behavior | Ordinary installed app | Managed learning tablet |
| --- | --- | --- |
| Quiz after configured active time **inside ARSHAVIN** | Supported by family learning gate | Supported |
| Device-wide observed screen allowance | Unavailable | Optional Device Owner + system-bound DeviceAdminService; not tied to whether the app UI is open |
| Android screen pinning | Parent requests it; system may ask confirmation; user can unpin using Android gestures | Reported as `pinned` if that is actual state |
| Managed learning gate | Unavailable from ordinary APK installation | Dedicated native-verified round, own DPC allowlisting, correct completion releases its task |
| Parent exit | Native parent toolbar/PIN; Android credential recovery | Native parent PIN; Android credential recovery disabled |
| Automatically reset/provision tablet | Never | Never from this app |

No AccessibilityService, overlay, Usage Access, or automatic provisioning is used. Version 0.2.0 adds a mini DPC receiver and system-bound DeviceAdminService. Device-wide mode is disabled by default and cannot be enabled unless this package is already Device Owner with a healthy service. It does not replace Android secure keyguard authentication.

See [managed learning gate guide](../docs/DEVICE_LEARNING_GATE_ANDROID_TH.md). Samsung Galaxy Tab A9+ is the intended acceptance device; its Android/One UI version is still unknown and no physical-device test is claimed.

## Offline content and exports

`tools/android-sync-assets.mjs` copies public runtime folders into build output and records per-file hashes.
The entry is `https://appassets.androidplatform.net/assets/site/family/index.html`.
No INTERNET permission is requested. Lesson source links open an external browser only after native parent authorization.
Bundled worksheet PDFs can be saved through Android's document picker, and then printed from a PDF application.
JSON/CSV history export also uses the document picker after native parent authorization. No general storage permission is needed.
An existing installed PWA/browser and this APK use different storage origins: browser learning saves do not automatically appear in the APK. Use an explicitly supported backup/import migration path; do not clear the old app until the transfer is verified.

Pinch zoom is enabled at the WebView layer. Game canvas movement can intentionally consume gestures, while text/dialog areas permit pinch.
Device testing remains necessary for physical gesture behavior, audio, manufacturer-specific screen pinning, accessibility services and printer output.

See [native security and bridge contract](../docs/ANDROID_NATIVE_SECURITY.md).
