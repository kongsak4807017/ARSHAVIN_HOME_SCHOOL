# Android native boundary and security

Updated 2026-12-19 (Asia/Bangkok). Scope: local Android development shell; ordinary-app mode by default.

## Trust boundaries

Bundled site files are served by AndroidX WebViewAssetLoader at `https://appassets.androidplatform.net/assets/site/`.
No arbitrary remote content is loaded into that WebView. Source links require native parent authorization and open the system browser.
File/content URL access, universal file access, mixed content and network loads are disabled. The manifest requests no network,
microphone, camera, location, storage, Usage Access, accessibility, overlay, device-admin or notification permissions.
Service-worker requests are intercepted with the same asset allowlist, so a worker cannot fetch a remote resource.

Native API uses WebViewCompat.addWebMessageListener, exposed as `window.ArshavinNative` only for the exact local HTTPS origin.
Every native request additionally checks its origin and that it comes from the main frame. Arbitrary URL/file/native method execution is not exposed.
A WebView lacking WEB_MESSAGE_LISTENER keeps the offline pages and native toolbar; bridge-based actions are unavailable.

The native toolbar remains separate from page DOM and available for a parent if a page fails.
This is a local parental convenience and focus mechanism, not tamper-proof control over a rooted device or an adult with developer access.

## Bridge contract v1

Request:
```json
{"id":"native-123","type":"getCapabilities","payload":{}}
```

Response on `ArshavinNative.onmessage`:
```json
{"id":"native-123","ok":true,"data":{"native":true,"bridgeVersion":1,"focusMode":"none","deviceWideTimer":false}}
```

| Type | Authorization | Result |
| --- | --- | --- |
| `getCapabilities` | Trusted origin/main frame | Real `none/pinned/managed` state; bridge/export capabilities; native PIN configured; existing DPC allowlisting; device-wide timer false |
| `requestFocus` | Native PIN or first setup verified by Android device credential when configured | Requests Android pinning/allowlisted lock task; returns actual state and pending-system-confirmation flag |
| `releaseFocus` | Native PIN | Requests exit and returns actual current state |
| `exportFile` | Native PIN then Storage Access Framework picker | Accepts ASCII filename, matching JSON/CSV MIME type and UTF-8 content limited to 8 MiB; returns success only after bytes written |

Request IDs allow only `A–Z a–z 0–9 _ . : -`, length 1–80. Unsupported commands and concurrent sensitive dialogs are rejected.
The native prompt is not approved by a JavaScript boolean, web PIN, localStorage value, origin path, or answer-history event.

`requestFocus` sends a system request; `ok:true` with `focusMode:"none"` and `systemConfirmationMayBePending:true` does not assert that pinning is active.
Consumers should refresh capabilities after returning from system UI. Screen pinning can be exited using Android's own gestures.
Managed lock task is reported only when ActivityManager reports LOCK_TASK_MODE_LOCKED; the app does not provision a device owner.
Completing a web learning round releases only the in-app quiz gate. It does not call stopLockTask: native pinning is ended by the parent.
A round token alone would not prove that submitted answers were correct. Automatic native release would require an authoritative native
round/answer verifier and separate replay/restart/device tests; this build does not claim that capability.

Native lifecycle dispatches `arshavin-native-lifecycle` with `detail.active` and updates `window.__ARSHAVIN_NATIVE_ACTIVE__`.
WebView timers pause in background. The web timer should also ignore long suspended gaps because renderer notifications can be delayed.

## Parent credential

Native PIN is separate from the web convenience PIN. It accepts 6–12 ASCII digits, uses a random 32-byte salt and
PBKDF2-HMAC-SHA256 with 210,000 iterations, and persists only salt/hash and retry state in private SharedPreferences.
Verification runs outside the UI thread and compares derived hashes in constant-time byte comparison.
The entered char arrays and derived byte arrays are cleared after use; PIN is never logged or sent to JavaScript.

After five failed attempts, delay is 30 seconds, doubling to a maximum of 30 minutes. Wall-clock and same-boot monotonic deadlines
are both stored so rolling the wall clock backward/forward does not remove a same-boot wait.
The Android lock credential provides explicit native PIN recovery when the device has one. A child who knows that device credential
also has that recovery authority; parents must protect it. Without one, first-use PIN setup is locally available and must be performed by the parent.
An app data reset deletes the credential and local learning data; this is not an anti-uninstall/device-owner product.

## Data and backups

Learner profiles/history remain in the bundled site's on-device origin storage. Exports require deliberate parent action and a selected document destination.
The installed browser PWA and the APK use different origins/storage areas. Existing PWA learning history does not migrate automatically;
any transfer requires an explicit supported backup/import path and verification before deleting the old app's data.
`allowBackup=false` plus full-backup and data-extraction exclusions cover cloud and device transfer domains.
Android documents manufacturer differences in device transfer behavior; this is a defense-in-depth configuration, not a claim about every OEM.
No synchronization server or analytics SDK is introduced.

All runtime assets are copied from the public repository into generated Android build output. No parent credential or personal learner data belongs in Git.
Development debug builds permit WebView debugging; production release builds do not.

## Platform limits

The ordinary app cannot guarantee a forced quiz over every unrelated app after ten minutes of device use.
UsageStatsManager needs separate user-granted Usage Access and provides statistics, not application-blocking authority.
Modern Android restricts background activity launches. This build neither requests those special permissions nor uses accessibility/overlay workarounds.
A managed-tablet product would require a separately reviewed DPC, provisioning workflow, emergency behavior, reinstall recovery, and real-device acceptance.

## Build and verification

The project pins AGP 9.0.1 / Gradle 9.1.0 / SDK 36 / Build Tools 36.0.0, with Java 17 source compatibility and a JDK 21 build host.
The local bootstrap uses official checksum-verified downloads. Command-line tools 19 are pinned because tools 24 delegate to a new global-bin CLI
which failed in this restricted host; the project-scoped Java SDK Manager avoids modifying that global installation.
SDK license acceptance is an explicit command flag. Native unit tests cover origin/path/export boundaries, salted PIN verification and retry caps.
The asset test verifies every generated byte against the source and SHA-256 inventory. The separate APK verifier opens the APK ZIP,
checks its file set against current public source files, hashes every packaged asset, and verifies the development signature.
Native unit tests are JVM policy tests, not instrumentation tests of a phone. Physical-device PIN, pinning, export and gesture behavior remain unverified.

Compilation/unit tests/lint are not evidence of a physical tablet test. Verify pinch, audio, background/resume, screen pinning, accessibility
and Storage Access Framework on the target tablet before releasing a signed production app.

## Official sources consulted

- Android local WebView content: https://developer.android.com/develop/ui/views/layout/webapps/load-local-content
- Origin-scoped bridge: https://developer.android.com/develop/ui/views/layout/webapps/native-api-access-jsbridge
- AndroidX Webkit releases: https://developer.android.com/jetpack/androidx/releases/webkit
- AGP 9.0.1 compatibility: https://developer.android.com/build/releases/agp-9-0-0-release-notes
- Java 21/Gradle compatibility: https://docs.gradle.org/8.5/release-notes.html
- Lock task versus screen pinning: https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode
- Background activity restrictions: https://developer.android.com/guide/components/activities/secure-bal
- Usage statistics permission: https://developer.android.com/reference/android/app/usage/UsageStatsManager
- Backup behavior: https://developer.android.com/identity/data/autobackup
- Application manifest: https://developer.android.com/guide/topics/manifest/application-element
