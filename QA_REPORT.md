# QA REPORT

## 2026-12-20 — Managed device learning gate, Android 0.2.0

Work continued on `feat/android-family-learning` after `064a47fc73a42efd067c271d2e96716990174829`. Remote main was rechecked at `d3ca431aeb20f353d62244e469f461450a4db1af` and remote feature at 064a47fc before committing. All source/build work is in `C:\KHOSAN\ARSHAVIN_HOME_SCHOOL`; no device provisioning, reset, install or physical enforcement result is claimed.

### Final artifact and native checks

- `node tools/android-build.mjs verify`: **BUILD SUCCESSFUL in 57s**, 48 tasks (27 executed/21 up-to-date), final log `.android-tools/logs/verify-1797701377777-gradle.bat.log`.
- JVM XML: **30 tests, 0 failures, 0 errors** (BridgePolicy 4, DeviceLearningCore 23, PinSecrets 3), timestamp2026-12-19T17:30:08Z (20 December in Thailand).
- `lint-results-debug.txt`: **0 errors/1 warning**, pinned AndroidX activity dependency has a newer version available. Six new feature-guard/context/string-resource warnings were resolved before this build. Gradle also reports deprecated features relevant to a future Gradle10 upgrade; the build remains pinned9.1.0.
- APK `android/app/build/outputs/apk/debug/app-debug.apk`: **version 0.2.0/code 2**, minAPI 26, **70, 494, 458 bytes**.
- SHA256 **`21607a4a79d166e02589f97cdad67bbc18ecaa9966877c350cb9deb441e2b9e6`**.
- `node --test tests/android-assets.test.mjs`: **2/2 pass**, 0 fail/skip. `node tools/android-verify-apk.mjs`: exact complete source/ZIP inventory, all file hashes and **APKSignatureSchemev2 PASS**, one development signer.
- Public runtime **3, 540 files / 80, 478, 080 bytes**. Evidence: `android/app/build/reports/apk-verification.json`, JVM XML under `test-results/testDebugUnitTest`, lint reports under `build/reports`.

### Web behavior, data and audio evidence

- `node tools/build-device-gate-bank.mjs --check`: exact deterministic 104 questions/52 lessons PASS.
- `node --test tests/family-store.test.mjs tests/device-learning-family.test.mjs`: **29/29 pass**. Native identity/timestamp/timingScope, original round, dedupe, quota/ACK failure, missing/deleted profiles, eviction and malformed scopes/ledger covered.
- `node tests/device-learning-family-browser.mjs`: **6 flows/4 viewports PASS, 0 runtime errors**; ordinary/old/nonmanaged/managed capability states, parent config/profile guards/import/report/export.
- `node tests/family-browser.mjs`: existing parent/profile/report/keyboard/export/delete flows **5 viewports PASS**.
- `node tests/family-gate-browser.mjs`: timer trigger, 1+2 extra questions, help/reload/correct progress, parent PIN, native lifecycle and managed precedence with retained pending answers **PASS**.
- `node tests/device-gate-browser.mjs`: **34 geometry checks/8 viewports PASS**, 200%text, keyboard, visible primary/parent controls, reduced motion, pinch permission, wrong-answer/hint/reload/stale-token/lost-response/double-submit/finish/parent paths. Native transport is an explicit mock.
- Gate speech: **104 questions, 624 spoken references, 620 distinct nonempty MP3 files**; **4 real localMP3 segments decoded/played/ended in Chromium with OS TTS voices empty**. Queue/highlight/stop/error/native-pause checks also passed.0 JS errors and0 third-party requests. Evidence `qa/family-android/device-gate/report.json` and PNGs, inspected visually for mobile/short landscape/200%/tablet/completion.
- `node tests/wordcraft-mobile-ui.mjs`: **55 checks PASS** after restoring minimum26px knowledge prompt.
- `node tests/wordcraft-cinematic-browser.mjs --gameplay-only`: fresh report at 2026-12-19T17:18:55.016Z says passed/success, true, 12 checks, 0 errors. All50 SFX/10 BGM and3 rarity encounters exercised. The MCP call timed out; completion was recovered from the newly written report and absence of the test process, rather than claiming a captured command exit. Gallery was not selected in this local run.

### Curriculum, offline and integration checks

- `node --test --test-concurrency=2 tests/*static-checks.mjs`: **53/53 pass**, 0 fail/skip; existing52lesson/PDF/teacher resources and5subject bundles remain valid.
- `node tools/build-wordcraft-cache.mjs --check`: **family-f947726b6fd65531**, 2708 assets/2669 speech/7 shared, 43, 814, 348 bytes.
- `node --test tests/biome-assets.test.mjs`: **4/4 pass**, actual file SHA/size, entry links, separate worker caches and release marker.
- `node tests/family-offline-browser.mjs`: actual offline root **244 resources** (all52 lessons), WORLD **20 resources**, Wordcraft **2708 verified resources** at the above final cache version; family/profile/gate reload and foreign-cache isolation PASS.
- `git diff --check`: no whitespace errors; Windows line-ending notices are informational.
- Previous head064a47fc CI was inspected: four workflows passed; WORLD workflow had stale v4 cache assertion and25/24px knowledge prompt failures. Both were corrected here and corresponding local regressions passed. New-head CI status must be read from PR66; prior-head results are not relabelled as new-head results.

### Remaining acceptance boundary

Samsung Galaxy Tab A9+ is confirmed child-only; Android 16/OneUI 8 is a tentative parent report. No real Device Owner setup, cross-app background launch, Home/Overview containment, emergency/power behavior, OEM process restart, TalkBack, actual touchscreen pinch or speaker-level result has been obtained. Ordinary installation does not activate managed control. Native PIN recovery via the child's Android credential is disabled for Device Owner; this development build has no separate parent recovery code. See `docs/DEVICE_LEARNING_GATE_ANDROID_TH.md` for exact physical acceptance steps.


## 2026-12-19 — Android family learning and mobile integration

This increment starts at `d3ca431aeb20f353d62244e469f461450a4db1af` in `C:\KHOSAN\ARSHAVIN_HOME_SCHOOL`, branch `feat/android-family-learning`. Remote main was rechecked at that same SHA before final integration. All evidence below comes from commands executed through DevSpace; no phone, tablet, screen reader or physical printer result is inferred.

### Final Android artifact

- APK: `android/app/build/outputs/apk/debug/app-debug.apk`, development version0.1.0, minimum Android8/API26.
- APK bytes: **71,613,068**. SHA256: `921739a070fc3dbcb61727f6708cb876d5cfc45d32bbc15b069a204726fbd73e`.
- Packaged assets: **3,536 files / 80,325,047 bytes**. Every source hash, asset byte count and complete ZIP/source file set matched. APK Signature Scheme v2 verified with one development signer.
- Final `node tools/android-build.mjs verify`: **BUILD SUCCESSFUL in52s**,48tasks (5executed,43up-to-date); valid JVM reports7passed/0failures; lint0errors/1dependency-update availability warning.
- `node --test tests/android-assets.test.mjs`: **2/2 passed**,0failures,0skips. `node tools/android-verify-apk.mjs`: source equality and signature PASS.
- Persisted evidence: `.android-tools/logs/verify-1797698877795-gradle.bat.log`, `android/app/build/reports/apk-verification.json`, `android/app/build/reports/android-assets-tests.log`, `android/app/build/reports/lint-results-debug.txt`.
- An earlier host-limited incremental process stopped before packaging. Its absence was confirmed before the successful resume; no parallel rebuild or device install was performed.

### Functional and regression evidence

| Command / inspection | Exact result |
| --- | --- |
| `node --test --test-reporter=spec tests/family-store.test.mjs tests/family-gate-core.test.mjs tests/wordcraft-*.test.mjs tests/world.test.mjs` | 278 tests: **277 passed, 0 failed, 1 skipped**. The skip is the optional current-release PCM comparison, not a game/runtime assertion. |
| `node --test --test-concurrency=1 --test-reporter=spec tests/*static-checks.mjs` | 52/53 passed initially; pixel-adventure cache-name contract rejected the new non-numeric suffix. Runtime cache name restored to canonical `arshavin-grade4-v61`; focused pixel-adventure suite then passed. No lesson content or print source was weakened. |
| `node tests/static-checks.mjs` after root cache changes | All 10 groups passed: required files, JavaScript parsing, 52 bilingual lesson structures, internal links, authored A4 sources, navigation/keys, local-only lesson logic, precache and capstone contracts. |
| `node tests/family-browser.mjs` | Parent setup/PIN, two profiles, isolated history, filters/CSV, reload, keyboard tabs, confirmed/cancelled deletion; five mobile/tablet viewports; no runtime errors. |
| `node tests/family-gate-browser.mjs` | Actual timer trigger, wrong-answer additions 1+2, help, retained correct answers after reload, wrong/right parent PIN, native pause/resume, same-profile tab clock handoff and cross-profile write protection. |
| `node tests/family-lessons-browser.mjs` | **52 actual lesson routes / 155 items**. Profile one: **310 records (52 wrong, 258 correct)**; profile two: **3 isolated records**. Incomplete forms produce no records. Native evaluators/feedback remain intact; labels/prompts are readable and duration is labelled whole-form. 50 native quiz states verified; HB-01/MAKER-02 use their original correct-feedback contracts. |
| `node tests/family-wordcraft-browser.mjs` | Eight actual wrong/correct answers across listening, spelling, sentences and knowledge; per-profile IDs, labels, assistance, retries, original rewards, scoped save, reload and parent report 4/8 = 50%; no runtime errors. |
| `node tests/family-world-browser.mjs` | Four mission modes and three reading modes; 14 actual submitted-answer records, assistance, save/legacy isolation, gate/native blocking, portrait/landscape and no runtime errors. |
| `node tests/world-browser.mjs` | Existing all-52 mission and reading routes, replay, rewards, persistence, keyboard/touch, building/removal and reading/mobile behavior passed. |
| `node tests/wordcraft-mobile-ui.mjs` | **55** action geometry/coverage checks across 360×800,390×844,844×390,915×412,1024×600,**844×318 and844×294**; real answers, keyboard focus,150% text and pinch-compatible CSS. No runtime errors. Primary actions stay visible; central question content can scroll in short landscapes. |
| `node --test tests/family-preview.test.mjs` | **8/8 passed**. Actual CLI serves expected HTML/module/PDF bytes/MIME, handles MP3/HEAD ranges, rejects private/traversal paths, invalid ranges and unsupported methods, and terminates cleanly. |
| Native Chromium OfflineAudioContext measurement | All 50 synthesized effects,10 complete tracks and overlap/clipping checks passed. Current active BGM RMS approximately −25.1 to −22.8 dBFS. Tool reference is 09e36e8; no claim is made that its entire delta is new versus d3ca431. |
| Android native verification before final asset refresh | Java 7/7 tests, assembleDebug and lint passed. Lint: 0 errors, 1 dependency-update availability warning. Final packaged-asset evidence is recorded below after source freeze. |

Local evidence: `qa/family-android/`, `qa/family-lessons/report.json`, `qa/family-wordcraft/report.json`, `qa/wordcraft-mobile/report.json` and `qa/wordcraft-mobile-audio/report.json`. Generated screenshots/audio are ignored by Git; test source is committed. CI uploads browser evidence when run.

### Historical upgrade transport limit

The full historical old-to-new Wordcraft upgrade harness did not produce a recoverable final result before the MCP request timed out. Its final status is **UNKNOWN**, not PASS and not a demonstrated production assertion failure. The baseline/archive, Windows path and held-request fixtures were corrected; the improved harness remains available for direct local/CI execution. Fresh offline installation and complete current-cache reload were independently verified at the final build identity. No live-site deployment is claimed by this increment.

### Implementation boundaries

- Timer measures focused foreground activity in ARSHAVIN; no Usage Access, cross-app blocking or background quiz launch is claimed.
- Correct answers finish the web learning round. Android screen pinning/managed lock-task retains its separate parent/system exit.
- Browser PIN is a local convenience gate. Native privileged operations have a separate PIN/Android credential recovery; no device provisioning/reset is performed.
- No existing PWA history is automatically migrated into the APK. No historic answer records are invented from old game scores.
- A4/PDF assets were not rewritten. The existing 52 packs / 509 pages / 52 guides / 5 bundles remain intact; this run's PDF checks are source/inventory/static artifact checks, not a new physical print run.
- Physical Android install, hardware pinch gestures, speaker perception, manufacturer pinning, TalkBack, NVDA/VoiceOver and Play Store release are not established by Chromium viewport tests.

### Offline and release-byte evidence

- `node tools/build-wordcraft-cache.mjs --check` reproduced **family-3e6bf680a5aa2bd7**, with **2,708** explicitly verified public assets, **2,669** MP3s, seven reviewed shared family files and **43,806,971 bytes**.
- All 24 CRLF-affected hashed text files and one SVG were normalized through verified DevSpace writes. Their canonical SHA256 values were checked; the builder now enforces Git-clean/raw-byte equality for all 2,708 assets, and narrow LF attributes prevent Windows/GitHub byte drift. Vendor source content was preserved.
- `node tests/family-offline-browser.mjs` passed with a clean exit: **241 root resources** compared byte-for-byte offline, all 52 lesson resources available, first/last lesson rendered, family UI and 104-question bank loaded, seeded foreign-cache isolation and canonical root worker registration verified.
- WORLD's complete **20-resource** cache, actual offline reload/reading/gate and Wordcraft's complete **2,708-resource** cache/release-query reload passed. No JavaScript runtime errors.
- The old root launcher URL now imports the canonical root policy; launcher and family registration use the same root worker. Root lookup/fallback reads only its own cache, preserving the games' separate scopes.

## Build status through HB-12
Date: 2026-07-21

CIT-10 was present on `main` at commit `f307889798ba8137483c1272191aec0d7937e750`. No open pull request existed at the start of the HB-12 increment. `README.md`, `planning/INTERACTIVE_WEB_ROADMAP_GRADE4.md`, `PROGRESS.md`, `CONTENT_SOURCES.md`, `QA_REPORT.md`, `CHANGELOG.md` and the most recent human-body/runtime files were inspected. `DECISIONS.md` does not exist; no replacement governance file was invented.

## HB-12 — Human Body and Health Capstone

| Area | Result | Exact evidence |
|---|---|---|
| TDD contract | PASS | Focused HB-12 test and CI wiring were committed before production files. GitHub Actions run #167, run ID `29838681802`, job ID `88661592976`, failed at enforcement because `subjects/human-body/human-body-health-capstone.html` did not yet exist; all pre-existing regression checks passed. |
| Authoritative grounding | PASS | WHO school-health and child/adolescent well-care guidance; WHO physical-activity and self-care resources; UNESCO health education; UNICEF child rights/data protection; W3C WCAG 2.2 |
| Bilingual structure | PASS (source inspection) | Thai document language; bilingual title, goals, vocabulary, WHOLE framework, activities, corrective feedback, assessment, worksheets and teacher guidance |
| Integrated human-body learning | PASS | Lesson connects nervous, musculoskeletal, breathing, circulation, digestion, kidney/water-balance, immune and hormonal systems using fictional scenarios and explicit model limits |
| Evidence and health-information quality | PASS | Learners separate known/unknown, evidence and model limitations; one observation is explicitly prohibited as a diagnosis |
| Healthy routines and body respect | PASS | Flexible sleep/rest, food/water, movement/rest, hygiene/environment and respectful-boundary options; restrictive eating, excessive exercise and body comparison are rejected |
| Privacy and safeguarding | PASS | Personal health records, symptoms, medicines, body measurements, family health information, forced disclosure and public diagnosis are prohibited; trusted adults and health professionals handle real concerns |
| Keyboard/accessibility | PASS (source inspection) | Native select, checkbox, radio and button controls; fieldsets, legends, labels and focusable polite feedback; no timer or drag-only dependency; AAC alternatives supplied |
| Local-only progress | PASS (source inspection) | Guarded storage under `arshavin.humanbody.capstone.v1`; no outbound lesson APIs |
| A4 worksheets | PASS (source inspection) | Exactly two `.worksheet` sections with A4 portrait rule and explicit page breaks |
| Teacher support | PASS | 60–90-minute sequence, answer guidance, misconceptions, access alternatives, safeguarding gate and four-level rubric |
| Navigation/offline | PASS (source inspection) | Homepage, fifty-two-lesson shell, reset key and service-worker v53 paths align |
| Automated regression | PASS on implementation/documentation head | GitHub Actions `Static learning-site checks`, run #176, run ID `29839772657`, exact head `cdce0d091b86cb0f7d5278132838427febe7338d`, job ID `88665359250`, conclusion `success`; checkout, Node setup, complete regression, focused HB-12 checks, evidence upload and enforcement all passed |
| Main governance reconciliation | PASS | HB-12 merge commit `cc2f4887b338c27df8565edd6770da1992153f80`; read-only workflow restoration `073c9b0ae0152a314c43b63abb563af81d61bfc8`; temporary workflow removal `16c93c35f9a2763391185fcd30612b1e68735150`; QA record `972eb623fc3a3aa3e101b1ab15593b839812643a`; CHANGELOG record `b739ba46045640278f66e3031c7e43294b8d0962` |
| Exact final governance-head CI | PASS | GitHub Actions run #188, run ID `29841168056`, exact head `e711a3a13de943e0f37cd6093831f16ca38137f7`, job ID `88670148667`, conclusion `success`; checkout, Node.js setup, complete 52-lesson regression, focused HB-12 suite, artifact upload and result enforcement all passed |

## Functional cases inspected
1. Movement scenario completes only with nervous, musculoskeletal, breathing and circulation connections plus an evidence-limited conclusion.
2. Meal/water scenario completes only with digestion, circulation and kidney/water-balance connections plus an evidence-limited conclusion.
3. Rest/sleep scenario completes only with nervous, immune and hormonal connections plus an evidence-limited conclusion.
4. Diagnostic claims from one observation are rejected.
5. Responsible health planning requires sleep, food/water, movement/rest, hygiene and respect while rejecting restrictive/excessive behaviour and personal-health-record collection.
6. Real concerns route privately to a trusted adult and appropriate health professional rather than peers or public posting.
7. Quiz requires all three answers and only saves `quizComplete` at 3/3.
8. Lesson completion requires `systemsComplete`, `planComplete` and `quizComplete`.
9. Storage reads/writes are guarded; storage failure does not block learning.
10. Lesson script contains no `fetch`, `XMLHttpRequest`, `WebSocket` or `sendBeacon`.
11. Lesson, script, worksheet, guide, homepage, shell, reset and service-worker paths match.
12. Complete regression manifest contains fifty-two lessons, one hundred four worksheet pages, fifty-one complete guides and fifty-two progress keys.
13. Temporary governance workflows are absent and the production static workflow has read-only contents permission.
14. No browser, device, assistive-technology, physical-print, GitHub Pages or offline-reload result is claimed without direct evidence.

## Verification still required
- Browser smoke test in current Chrome, Safari, Firefox and Edge.
- Android/iPad, 200% zoom, keyboard-only path and visible-focus inspection.
- NVDA/VoiceOver reading order and live-feedback announcement test.
- Physical A4/PDF inspection for clipping and exact two-page output.
- GitHub Pages HTTPS and offline reload after first visit.

## Current QA decision
**ACCEPTED WITH CONDITIONS** — all fifty-two lessons, one hundred four A4 sheets and fifty-one complete teacher guides are integrated at source level. Exact implementation and final governance-head CI both passed. Browser, assistive-technology, physical-print, GitHub Pages and offline-runtime results are not claimed without evidence.


## 2026-11-02 — Large-print / direct-lesson QA evidence
### Verified by GitHub Actions print generator
- Workflow run **41475040645**: SUCCESS.
- Teacher-guide remediation executed; audit result: **PASS 52/52**.
- Individual worksheet generation: **52 PDFs**.
- PDF validation: **52 files, 232 A4 pages**, A4 geometry validated and visible URL/generated-footer patterns rejected by automated text checks.
- Subject bundles: Human Body **54 pages**; AI Science **43**; Environment **45**; Maker Engineering **45**; Citizenship **45**.
- Repository inventory after generation: 52 individual PDF files, 5 bundle PDFs, 52 teacher-guide HTML files.

### Verified source-side checks before final gate
- Direct lesson shell focused check: PASS.
- Large-print worksheet source contract: PASS for 52/52 worksheet HTML files.
- Worksheet source files contain no script tags or inline print handlers after normalization.

### Still not claimed without direct evidence
- Physical printer margin/feeding behavior on a specific printer model.
- Android/iPad native print-dialog behavior.
- NVDA/VoiceOver end-to-end reading order.
- Visual inspection of every one of the 232 PDF pages; automated geometry validation does not replace page-by-page human review.


## 2026-11-08 — Explicit A4 implementation verification (PR #59)

This section supersedes the historical two-page/232-page print results above.

### Final artifacts and automated checks
- 52 individual PDFs, 509 authored A4 pages. Source/PDF count equality, A4 geometry, text safety margins, visible generated-footer exclusions and no nested response-box overflow are enforced.
- Five subject bundles: Human Body 101, AI Science 94, Environment 115, Maker Engineering 92, Citizenship 107 pages. Bundle totals equal member PDF totals.
- HB-11: seven authored pages; Fictional scenarios, Consent checklist, Trusted-adult map, Help-seeking script and Privacy filter remain on complete intentional pages. No automatic split or blank tail.
- 1,292 baseline instructional/safety passages preserved outside learner metadata; full HB-01 rubric and complete MAKER-09 three-trial/four-column record table restored.
- All source pages have prompts. Response continuation compaction preserves authored writing lines; merged ordered lists retain continuous numbering and continuation labels are consecutive.
- Table/body instructional text is 22pt with bundled Noto Sans Thai; supporting header translation is 14pt. Actual writing tables expand rather than leaving only an expanded outer frame.
- Full local test run: 69 suites PASS. Local print pipeline and all-page inventory PASS.

### Visual review coverage
- All 59 final contact sheets inspected: Human Body sheets 1–12 (101 pages), AI sheets 1–11 (94), Environment sheets 1–13 (115), Maker sheets 1–11 (92), Citizenship sheets 1–12 (107).
- Every one of 509 PDF pages appears exactly once in contact-sheet inventory; all 509 preview PNGs exist.
- Full-size review includes all seven HB-11 pages, corrected MAKER-09 page 9, HB-12 pathway pages 9–10, ENV-06 page 14, and corrected ENV-09 page 3/CIT-06 page 10. Header/body table spacing, nested-border overlap and ordered-list restarts were corrected before signoff.
- Independent final review: no outstanding Critical or Important findings. Last two corrected numbering pages were re-rendered and visually rechecked after the complete 59-sheet review.

### Browser evidence
- Desktop Chromium: all 52 lesson routes return HTTP 200, render headings and expose PDF downloads; zero page JavaScript errors.
- Homepage at 390px: no horizontal overflow; desktop/mobile captures retained locally.
- HB-11 cached offline reload PASS after service-worker activation. Cache advanced to v56 and includes bundled Thai font.

### Release gates and limits
- Exact final-head GitHub checks and published GitHub Pages file hashes must pass before reporting the live site complete. Final run/merge evidence is recorded in PR #59 and delivery message.
- Physical printers, Android/iPad native print dialogs, Safari/Firefox/Edge and NVDA/VoiceOver are not claimed from this desktop Chromium verification.
- Nonblocking design deviations: compact repeating page title 21pt/header 29mm and pilot safe padding retained (see DECISIONS); some intentional short-table continuations could be condensed further. These do not clip content or leave promptless/blank-tail pages.
