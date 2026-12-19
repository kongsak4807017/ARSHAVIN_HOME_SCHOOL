# PROGRESS

## 2026-12-20 — Managed device learning gate, Android 0.2.0

- Implemented the clarified cross-app flow as opt-in Device Owner + system-bound DeviceAdminService, with persisted observed usable-screen budget, monitoring gaps and call/communication pause. UI need not remain open once correctly provisioned/enabled.
- Added a separate native-controlled game task, native answer/token/completion checks, bounded escalating queue, independent parent PIN escape and failure recovery. No tablet enrollment/reset/install was performed.
- Added responsive pixel gate with persistent actions, 200% text, offline natural MP3 reading, hints and exact 104-question projection spanning all 52 lessons.
- Integrated managed policy/status and native answer receipts into Family. Profile changes are guarded while active; durable import/ACK preserves original learner, round, timestamp and observed-active timing without duplicates.
- Paused existing in-app rounds during managed scheduling; repaired Wordcraft 26px minimum and stale WORLD cache assertion. Added native Android CI alongside web checks.
- Target confirmed: child-only Samsung Galaxy Tab A9+; Android16/OneUI8 is tentative pending device read. Device Owner behavior, YouTube interruption, system buttons and physical accessibility are not yet verified.
- Final local Android verification: JVM 30/30, asset tests 2/2, lint 0 errors / 1 existing dependency-availability warning; development signature and all 3,540 source assets verified. APK 0.2.0 is 70,494,458 bytes; exact hash/evidence in QA_REPORT.md.
- Web verification:29 family unit tests, 34 gate geometry checks / 8 viewports, real 4-segment MP3 playback, managed and existing family flows, 55 mobile checks, 53 static suites, 4 asset tests and real offline reloads passed. Browser-native bridge tests are mocks, not device enforcement evidence.
- Curriculum remains 52 lessons / 52 large-print packs / 509 authored A4 pages / 52 teacher guides / 5 subject bundles; no worksheet recomposition.


## 2026-12-19 — Android family-learning development increment

- Prepared the complete repository in `C:\KHOSAN\ARSHAVIN_HOME_SCHOOL` on `feat/android-family-learning`, starting from `d3ca431a`; remote main was rechecked unchanged before integration.
- Added a native offline Android shell, scoped SDK/Gradle helpers, parent-native controls, parent-authorized document export and exact packaged-asset/signature verification.
- Added six-profile local family hub, per-profile saves/policies, protected parent administration and retained-history JSON/CSV reports.
- Connected **52/52 original lesson quizzes (155 items)** plus Wordcraft listening/spelling/sentence/knowledge and WORLD mission/reading modes to actual submitted-answer records. Whole-form timing is labelled as such; legacy saves are not fabricated into historical answers.
- Added configurable in-app foreground intervals, bounded escalating review questions, reload-safe progress, parent escape and native lifecycle pause. Device-wide monitoring/enforcement is not implemented.
- Shipped mobile action trays, 100/125/150% reading text and scene-aware BGM arrangements; retained speech priority and intentional mute/zero volume.
- Reconciled root PWA workers so launcher and family/lesson pages use one root policy; game workers keep their narrower scopes.
- Existing curriculum totals remain **52 lessons / 52 large-print packs / 509 authored A4 pages / 52 teacher guides / 5 subject bundles**. No worksheet recomposition was performed in this increment.
- Final Android debug APK verified: **71,613,068 bytes**, **3,536 bundled files**, exact source/ZIP hash equality and development signature PASS. JVM7/7, Android asset tests2/2, lint0errors/1version-availability warning. SHA256 and detailed evidence are recorded in the newest section of `QA_REPORT.md`.

## Current release target
Grade 4 learning website plus Android family-learning development build. New Android work is on the feature branch; published GitHub Pages deployment is tracked separately.

## Completion counters
- Interactive bilingual lessons: **52 / 52**
- A4 student worksheet packs: **52 / 52 — 509 explicitly authored pages**
- Teacher guides/rubrics: **52 / 52 complete guides**
- Subjects represented in the runtime: **5 / 5**
- Human Body sequence: **12 / 12 complete**
- AI Science sequence: **10 / 10 complete**
- Environmental Science sequence: **10 / 10 complete**
- Maker Engineering sequence: **10 / 10 complete**
- Citizenship sequence: **10 / 10 complete**
- Shared runtime capabilities: **lesson navigation, local progress overview, offline cache, static regression checks, GitHub Actions static QA with downloadable evidence**

## Completed lesson inventory
- Human Body: HB-01 Sleep; HB-02 Bones and Joints; HB-03 Muscles and Rest; HB-04 Breathing and Safer Air; HB-05 Circulation and Safer Care; HB-06 Digestion and Responsible Food Information; HB-07 Excretion, Kidneys and Water Balance; HB-08 Nervous System, Brain, Senses and Responsible Health Information; HB-09 Immunity, Germs, Vaccines and Responsible Health Information; HB-10 Hormones, Growth and Respectful Health Information; HB-11 Body Privacy, Boundaries, Consent and Trusted Help; **HB-12 Human Body and Health Capstone**.
- AI Science: AI-01 Fact/Opinion/Check; AI-02 Personal Data and Consent; AI-03 Data and Bias; AI-04 Patterns, Features and Edge Cases; AI-05 Decisions, Confidence and Human Escalation; AI-06 Recommendation, Ranking and Fair Choice; AI-07 Robots, Sensors and Fail-Safe Systems; AI-08 Generative AI, Provenance and Verification Before Use; AI-09 Image Recognition, Errors and Privacy; AI-10 Responsible AI Capstone.
- Environmental Science: ENV-01 PM2.5; ENV-02 Water Cycle; ENV-03 Soil and Erosion; ENV-04 Waste and the 5Rs; ENV-05 Household Energy, Efficiency and Responsible Choices; ENV-06 Climate, Weather and Responsible Preparedness; ENV-07 Ecosystems, Biodiversity and Responsible Observation; ENV-08 Floods, Droughts and Community Resilience; ENV-09 Noise, Light Pollution and Safer Environmental Design; ENV-10 Chiang Rai Environmental Action Capstone.
- Maker Engineering: MAKER-01 Levers; MAKER-02 Pulleys and Gears; MAKER-03 Wheels and Axles; MAKER-04 Structures and Strength; MAKER-05 Materials, Properties and Responsible Selection; MAKER-06 Friction, Surfaces and Safer Motion Design; MAKER-07 Magnets, Forces and Safe Sorting-System Design; MAKER-08 Simple Circuits, Energy and Electrical Safety; MAKER-09 Heat, Insulation and Safe Container Design; MAKER-10 Community Engineering Design Capstone.
- Citizenship: CIT-01 Rights and Digital Kindness; CIT-02 Community Decisions; CIT-03 Media Evidence; CIT-04 Peaceful Conflict Resolution; CIT-05 Community Institutions and Responsible Participation; CIT-06 Public Rules, Fairness and Reviewing Decisions; CIT-07 Community Budgets, Public Resources and Transparent Choices; CIT-08 Community Data, Surveys and Responsible Reporting; CIT-09 Emergency Rumours, Risk Communication and Responsible Help; CIT-10 Community Citizenship Action Capstone.

## 2026-07-21 — HB-12 Human Body and Health Capstone
- [x] Complete bilingual final capstone integrating body systems, evidence, healthy routines, privacy, respectful communication and trusted-help escalation.
- [x] Keyboard-native systems connection canvas and responsible health-plan workflow with corrective bilingual feedback.
- [x] WHOLE framework: Watch the whole system, Hold claims to evidence, Organize supportive routines, Limit personal data and labels, Escalate respectfully.
- [x] Explicit prohibition on diagnosis, personal health records, body comparison, restrictive or excessive behaviour, learner profiling and forced disclosure.
- [x] Guarded local-only completion under `arshavin.humanbody.capstone.v1` using `systemsComplete`, `planComplete` and `quizComplete`.
- [x] Exactly two print-ready A4 worksheet pages and a 60–90-minute teacher guide with answer guidance, misconceptions, accessibility alternatives, safeguarding boundaries and a four-level rubric.
- [x] Homepage, fifty-two-lesson shell, reset key, service-worker v53, focused HB-12 checks and complete 52-lesson regression integration implemented on an isolated branch.

## Acceptance status
**ACCEPTED WITH CONDITIONS** — all fifty-two lessons, one hundred four printable A4 sheets and fifty-one complete teacher guides are integrated at source level. Exact final-head CI is required before merge. Browser/device, assistive-technology, physical A4 print, GitHub Pages and offline-reload verification remain required.

## Next action
Perform a read-only Galaxy Tab A9+ preflight (exact model/Android/One UI/WebView, existing management/accounts and backup readiness), then prepare explicitly approved Device Owner setup and the one-minute cross-app acceptance scenario. Any reset is a separate consequential approval. Verify YouTube interruption, Home/Overview, wrong/correct queue, parent escape, screen-off/reboot, offline speech, TalkBack and receipt import on the actual device.


## 2026-11-02 — Direct lessons + large-print worksheet release
- [x] Lesson pages no longer render the full 52-lesson catalogue above lesson content; shared navigation is compact Home/Previous/Next plus current lesson resources.
- [x] Large-print worksheet source contract applied to all 52 worksheet HTML files: 22pt print body target, A4 portrait, approximately 10–12 mm handwriting-line rhythm, enlarged answer boxes/check marks, and script-free printable sources.
- [x] Teacher guides: **52 / 52 complete**. HB-01 guide added; legacy guides remediated with explicit preparation/developing-writer/accessibility guidance while preserving lesson-specific answer guidance.
- [x] Canonical print artifacts generated and validated: **52 individual PDFs, 232 A4 pages**.
- [x] Subject worksheet bundles generated: Human Body 54 pages; AI Science 43; Environment 45; Maker Engineering 45; Citizenship 45.
- [x] Homepage exposes five “Download all worksheets” subject PDF bundles.
- [x] Service worker advanced to v55; PDF files use same-origin cache-on-first-request rather than install-time precache.
- [ ] Final exact-head static CI and published GitHub Pages smoke test required before release merge.


## 2026-11-08 — Explicit A4 remediation verification
- All 52 packs now use authored A4 pages: Human Body 101; AI Science 94; Environment 115; Maker Engineering 92; Citizenship 107. Total 509 pages, including HB-11 7 pages.
- Restored and pinned 1,292 canonical instructional/safety passages, the detailed HB-01 rubric and MAKER-09 three-round record table.
- Removed promptless continuation pages; answer boxes/lines remain attached to their prompts. Actual child geometry replaces expanded-border occupancy.
- Main table/body text is 22pt; supporting header text is at least 14pt. Bundled OFL Noto Sans Thai makes layout independent of workstation fonts.
- Local browser smoke: 52 lesson routes, headings and PDF links, zero JavaScript errors; 390px homepage without horizontal overflow; cached HB-11 offline reload.
- Local verification: 69/69 suites, all 509 PDF pages, all five bundle totals and independent visual review of 59/59 contact sheets PASS. Exact-head GitHub CI and published-file hashes are the remaining release gates for PR #59.
