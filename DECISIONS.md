# DECISIONS

## 2026-12-20 — Opt-in managed device learning gate

- Implement the clarified cross-app requirement as an explicit Device Owner mini-DPC with system-bound DeviceAdminService. This supersedes the 19 December in-app-only boundary for managed installations only. Ordinary APK/PWA installations retain their existing in-app behavior.
- Count observed interactive, unlocked screen time without reading other apps' names/content. Retain observed budget across restarts, expose monitoring gaps, pause during screen-off/keyguard/learning rounds and reported call/communication audio mode. Service rebinding is not a guarantee of uninterrupted OEM execution.
- Keep Android keyguard credentials intact. A dedicated non-exported gate activity owns managed lock task; native question IDs/tokens/revisions, persisted receipts and completion checks authorize release. Public JavaScript/localStorage cannot assert success.
- Preserve completed questions and cap extra practice at the parent-selected limit (maximum 12), with guided help and an independent native parent escape. Handle WebView failure and lock-task exit errors without removing parent controls.
- Keep the native parent PIN separate from a child's Android unlock credential. Disable Android-credential recovery whenever this app is Device Owner; disclose that this development build has no separate parent recovery code.
- Freeze the active learner while managed policy is enabled. Import native answers with original identity/timestamp/round and observed-active timing; ACK only durably stored, retained records. Missing profiles, conflicting receipts and quota errors remain visible and unacknowledged.
- Reuse 104 curriculum-linked questions and packaged natural-speech recordings. Keep child data local; no overlay, Accessibility Service, Usage Access, automatic provisioning or reset.
- Target Samsung Galaxy Tab A9+ used only by the child. Android 16 / One UI 8.0 is the parent's tentative report, not a device-read fact. Physical enrollment and any reset require a separate concrete, approved setup step after preflight.
- Add native JVM/lint/build/artifact verification to CI alongside explicit bridge-mock browser checks. Do not label simulated tests as Android enforcement, Samsung, TalkBack or physical gesture evidence.


## 2026-12-19 — Android family learning, evidence and focus boundaries

- Keep one static HTML/CSS/vanilla-JS learning runtime for web and Android. Android loads bundled content through a local HTTPS origin; no child data is sent to servers.
- Freeze profile ownership per loaded page. A stale tab cannot move a game save into another child's namespace. Preserve legacy anonymous saves instead of attributing them to a newly created profile.
- Log explicit submitted answers with their original labels and evaluator result. Do not reconstruct historical attempts from existing scores. Retain whole-form timing as whole-form timing.
- Parent policies are opt-in. Escalating review adds 1,2,4… up to the configured cap (maximum12 extras), retains completed answers, offers help and always provides parent escape.
- Measure only foreground ARSHAVIN time. Screen pinning is optional and parent-started. Do not infer device-owner control, request unrelated app usage permissions, or auto-provision/reset the user's tablet.
- Native PIN and platform credential recovery are separate from the web convenience PIN. Native privileged actions require parent authorization; a web correctness callback cannot silently release Android lock task.
- Retained-history reports explicitly expose limits/dropped counts. PIN material and raw credentials are excluded from exports. The Android and PWA origins remain separate until an explicit supported migration is implemented.
- Use one root worker registration for the launcher, family hub and lessons, with separate game-scoped workers. Offline whitelists contain only public runtime assets, never learner exports or parent credentials.

## 2026-11-02 — Canonical print artifacts are pre-rendered PDFs

**Decision:** Student worksheet printing uses committed, pre-rendered A4 PDFs as the canonical print artifact. Worksheet HTML remains an accessible source/fallback.

**Why:** Browser print headers and footers such as date, time and URL are controlled by the browser print dialog and cannot be reliably disabled by site CSS. PDF generation can explicitly set A4 page geometry and disable browser headers/footers before the file reaches the learner.

**Implementation:** 22pt print body target; Grade-5-sized handwriting space; 52 per-lesson PDFs; 5 subject bundles; worksheet source HTML contains no JavaScript print controls. PDFs are validated for A4 geometry and obvious visible URL/generated-footer text.

**Trade-off:** PDF artifacts increase repository size and must be regenerated after worksheet changes. Build-time tooling remains separate from the browser runtime.


## 2026-11-08 — A4 release corrections
- Treat current explicit source pages as authoritative. The release build validates them and does not recompose them or push automated source changes. A manual rebuild workflow provides reviewable artifacts.
- Measure instructional children and actual writing surfaces, not a stretched activity border. Consolidate only matching consecutive activity fragments whose combined source fits measured A4 geometry; inspect their PDF output.
- Preserve baseline instructional/safety text independently of layout. Metadata recognition is restricted to actual leading learner fields. Multiple tables must be authored separately rather than silently dropping later tables.
- Ship Noto Sans Thai with its OFL license for reproducible print layout. Main instructional/table text is 22pt; supporting title text 14pt. Keep the compact 21pt repeating page title, 29mm header and 8mm/11mm padding used by the pilot: this preserves room for bilingual instructions and writing. These differ from the initial 28–30pt/26mm/10–12mm design targets; PDF text-safety margins and all-page visual review remain mandatory.
- Physical-printer feeding/margins, Android/iPad native print dialogs and assistive-technology end-to-end checks are not claimed from desktop automation.
