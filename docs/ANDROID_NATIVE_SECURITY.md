# Android native boundary and security

Updated 2026-12-20 (Asia/Bangkok). Development version 0.2.0. Ordinary installation remains supported; device-wide learning is an optional Device Owner mode and is disabled by default.

## Trust boundaries

Bundled site files use AndroidX WebViewAssetLoader at `https://appassets.androidplatform.net/assets/site/`.
MainActivity loads only bundled content. External HTTPS sources require native parent authorization and open a system browser.
File/content URL access, universal file access, mixed content and network loads are disabled. The manifest requests no INTERNET,
microphone, camera, location, general storage, Usage Access, overlay, accessibility or notification permissions.

A mini DPC receiver and system-bound DeviceAdminService are declared with `BIND_DEVICE_ADMIN` protection.
Declaring them does not grant Device Owner authority. No automatic provisioning, device reset, wipe, password-reset or force-lock policy is implemented.
The app does not use `DevicePolicyManager.lockNow()` and does not replace Android keyguard credentials.

The exact local HTTPS origin and main-frame checks protect every WebMessage request. Request IDs are restricted to
`A–Z a–z 0–9 _ . : -`, length 1–80. Arbitrary native method, file, URL or command execution is not exposed.
Existing exports retain ASCII filename/matching JSON/CSV MIME checks and an 8 MiB UTF-8 limit.

The native parent toolbar is outside page DOM and remains available if a WebView renderer fails.
This is not a claim of tamper resistance against root, ADB, a modified APK, or an adult with developer access.
Development builds allow WebView debugging. Production release builds require private signing and device acceptance.

## MainActivity bridge v2

Requests and replies retain the v1 envelope:

```json
{"id":"native-123","type":"deviceLearningStatus","payload":{}}
```

Replies use `{id,ok,data}` or `{id,ok:false,error}`.

| Command | Boundary and authorization |
| --- | --- |
| `getCapabilities` | Trusted origin/main frame; bridgeVersion 2 and deviceLearningController true. deviceWideTimer is true only if this app is Device Owner and the service component is available. This is capability, not a claim the timer is enabled or healthy. |
| `requestFocus` / `releaseFocus` | Native parent PIN. Ordinary manual screen pinning remains user-exitable. Disabled while managed learning policy is enabled, to avoid overlapping lock tasks. |
| `exportFile` | Native parent PIN followed by Android document picker. Success only after bytes are written. |
| `deviceLearningStatus` | Trusted main frame. Returns actual managed/enabled/profile/policy, remaining observed budget, pending round, service heartbeat, monitoring-gap count and error state. |
| `configureDeviceLearning` | Only the Family main document, bounded profile/policy fields, then native parent PIN. Enable requires this package be Device Owner, fresh service heartbeat, configured parent PIN, valid bundled bank and no existing locked/pinned task. |
| `deviceLearningJournal` | Only Family main document, no pending gate, batch 1–200. |
| `acknowledgeDeviceLearningJournal` | Only Family main document, no pending gate, 1–200 bounded ASCII receipt IDs; called after durable web import. |

Read-only status/journal and ACK are not subject to the 500 ms sensitive-action dialog spacing.
Family is already a trusted bundled application that stores local learner history. Native journal operations are not exposed to
remote content or the separate gate document. Family's parent UI protects report presentation and export; local developer access is out of threat scope.

MainActivity injects `window.__ARSHAVIN_DEVICE_LEARNING_ENABLED__` and emits
`arshavin-device-learning-state` with `{enabled,profileId}` on page load, resume and policy changes.
This flag tells the old in-app web timer to pause; it is not used as native authorization.
The Family UI freezes profile switching/deletion while managed policy is enabled.

## Device Owner learning controller

`DeviceLearningAdminReceiver` declares no wipe-data, force-lock, password or camera policies.
`DeviceLearningService` extends DeviceAdminService (API 26) and uses runtime screen-state broadcasts plus a one-second sampling loop.
Android binds it for device management; ARSHAVIN's activity need not remain open. There is no generic FGS, overlay or AccessibilityService.

Native policy is held in private SharedPreferences. A native monotonic observed budget counts only when the screen is interactive,
keyguard is not showing, no gate is pending/visible, and AudioManager is not reporting a call/communication session.
It does not read which video or external application is being used. The communication exception is conservative and can include VoIP.

Gaps longer than five seconds or process reconnection increment a monitoring-gap counter instead of inventing usage.
Previously observed usage is retained. The system can kill/rebind a DeviceAdminService under memory pressure; OEM/process behavior must be tested.
Corrupt policy/round data disables enforcement and reports an error in this development version. Parseable journal entries are retained.
This fail-open recovery is explicit and is not presented as anti-tamper enforcement.

The DPC saves its previous lock-task allowlist/features before applying its own temporary configuration. Its own package alone is allowlisted
for the learning gate. On API 28+, global actions, system information and keyguard features are retained; Home/Overview are not enabled.
Disabling restores saved policy values. No factory-reset, safe-boot, account, system-app or broad user restrictions are automatically applied.

Native policy/budget/round/receipt transitions are committed together. Periodic budget observations use the same preferences.
Question/answer/finish mutations restore their in-memory round on a failed persistence operation.
An earned next allowance and finished round are saved before the activity exits.

## Dedicated gate activity and bridge

DeviceGateActivity is non-exported, has a separate task affinity, and is excluded from Recents.
Its WebView main document is restricted to exactly:

`https://appassets.androidplatform.net/assets/site/family/device-gate.html`

It does not expose exports, navigation, parent settings or general MainActivity commands. It will not start managed lock task while keyguard is showing.
Before answer/hint/finish mutations it verifies actual `LOCK_TASK_MODE_LOCKED`; a pinning-looking window is not accepted as a managed lock.

| Command | Native behavior |
| --- | --- |
| `deviceGateState` | Returns native phase, roundId, revision, frozen profileId, completed/total/added/cap, interval and current question. |
| `deviceGateAnswer` | Requires exact pending roundId/current question token and a valid choice index. Native checks the bundled correct answer, persists receipt/progress and rotates token even after a wrong answer. |
| `deviceGateHint` | Requires matching round/token; records assistance and increments revision. |
| `deviceGateFinish` | Requires every native required item be completed; persists next allowance, stops its own lock task and finishes the separate task. |
| `deviceGateParent` | Opens native parent PIN authorization; successful escape disables policy and exits. |

The bank `site/family/device-gate-questions.json` projects the existing 104 questions/52 lessons.
Selection avoids duplicate IDs within a maximum 17-item round. Wrong answers add 1, 2, 4, then the remaining configured cap (default max extra 12).
The current wrong item still requires correction. Already completed answers are retained. Tokens make duplicate/stale submissions fail.
A client-supplied success flag, journal entry, score, DOM state or localStorage value cannot release the gate.

Correct-index guidance is exposed only after repeated errors or repeated explicit hint requests; assistance is recorded.
Expected answers are naturally present in bundled offline assets, so this does not claim secrecy from someone extracting the APK.

Answer duration is `native-observed-active-attempt`: only sampled, interactive, unlocked gate time with window focus.
Native PIN dialogs and screen-off gaps do not count as observed answer time. It is not a precise cognitive reaction-time measurement.

## Parent credential and recovery

The native parent PIN is separate from the web convenience PIN. It accepts 6–12 digits and uses a random 32-byte salt,
PBKDF2-HMAC-SHA256 with 210,000 iterations and constant-time derived-hash comparison. No clear PIN is saved or sent to JavaScript.
Failures cause a delay after five attempts: 30 seconds, doubling to 30 minutes. Same-boot monotonic and wall-clock deadlines resist simple clock changes.

Ordinary installation retains Android device-credential recovery. **When this package is Device Owner, Android credential recovery is disabled,
even while the learning policy is off.** A child may know the normal device PIN, which must not grant parent authority.
Initial parent setup must be completed by the adult before handing over the managed tablet. This experimental build has no separate parent recovery-code system;
the parent must retain their native PIN. Device Owner provisioning/recovery is a separate administrator procedure, never a hidden in-app bypass.

The native parent toolbar remains accessible during renderer failure, and native error content scrolls on short displays.
Power/global actions are not disabled by this app's policy. Emergency/call/keyguard behavior still requires the intended tablet acceptance test.
No physical-device behavior is inferred from browser mocks or JVM tests.

## Receipt journal and data

Native answer receipts retain profileId, question/prompt, submitted/correct answer, correctness, subject/lesson skill, hint/assistance,
attempt number, observed active duration, round/session IDs and ISO UTC timestamp. The native unacknowledged journal retains at most
2,000 entries across profiles, with a dropped-entry counter.

Family imports batches durably and deduplicates receipt IDs before ACK. Pending gate state blocks journal reads/ACK in MainActivity.
Unmatched/deleted learner profiles are not silently acknowledged. CSV/JSON export is an analysis feature, not a complete family restore promise.

Browser/PWA and APK origins are separate; old browser saves do not migrate automatically. No cloud service, tracking SDK or remote synchronization is introduced.
Backup/transfer exclusions remain in place; OEM device-transfer behavior must be checked. Neither learner private data nor APK/SDK build output belongs in Git.

## Build and verification

Pinned toolchain remains AGP 9.0.1 / Gradle 9.1.0 / SDK 36 / Build Tools 36.0.0, Java 17 source on a JDK 21 host.
JVM policy tests exercise observed budgets, screen-off/gap/restart treatment, policy bounds, bounded penalties, stale tokens,
native-required completion, hints and rollback snapshots. These are not instrumentation tests of DPC binding, lock task or Samsung Android behavior.

Use the root verify command, asset tests and APK signature/source-hash verifier after all code integration.
Target device is Samsung Galaxy Tab A9+; Android/One UI and device-sharing status remain to be confirmed.
See [device learning gate guide](DEVICE_LEARNING_GATE_ANDROID_TH.md) for the acceptance matrix and deployment boundary.

## Official sources

- Local WebView content: https://developer.android.com/develop/ui/views/layout/webapps/load-local-content
- Origin-scoped bridge: https://developer.android.com/develop/ui/views/layout/webapps/native-api-access-jsbridge
- DeviceAdminService: https://developer.android.com/reference/android/app/admin/DeviceAdminService
- Managed lock task: https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode
- Background activity restrictions: https://developer.android.com/guide/components/activities/secure-bal
- Android 16 Device Owner BAL implementation: https://android.googlesource.com/platform/frameworks/base/+/android16-release/services/core/java/com/android/server/wm/BackgroundActivityStartController.java
- Keyguard semantics: https://developer.android.com/reference/android/app/KeyguardManager
- Device Owner/provisioning: https://developer.android.com/reference/android/app/admin/DevicePolicyManager
- Interactive state: https://developer.android.com/reference/android/os/PowerManager
- Backup behavior: https://developer.android.com/identity/data/autobackup
