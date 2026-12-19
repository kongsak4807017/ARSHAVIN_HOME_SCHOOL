# CHANGELOG

## 2026-12-20 — Android 0.2.0 managed learning gate

### Added

- Opt-in Device Owner management service for observed usable-screen allowances independent of the ARSHAVIN UI, with persisted budget, monitoring-gap status and call/communication pause.
- Dedicated native-managed learning activity, authoritative answer checks, rotating question tokens, bounded 1→2→4 question additions, atomic round/history persistence and native parent recovery controls.
- Responsive pixel forest/door game with large questions, persistent action tray, hints, reduced motion, keyboard support and offline MP3 question/choice reading with current-text highlighting.
- Managed policy/status controls in Family; native receipt import with retained-history deduplication, original learner/round/time provenance and ACK only after durable retention.
- Deterministic 104-question/52-lesson native bank, 23 additional JVM tests, bridge contract/browser tests, Thai operator/developer guides and native Android CI job.

### Fixed

- Pause and preserve an existing in-app review round while managed device policy owns scheduling; block conflicting manual pinning and profile changes.
- Keep native parent escape usable after WebView or stopLockTask failure, roll back partial policy changes, and pause local audio before native WebView timers stop.
- Restore Wordcraft knowledge prompt minimum 26px required by the cinematic regression; validate versioned WORLD cache isolation without hard-coding the obsolete v4 namespace.
- Root offline cache v62 includes the new public gate assets; regenerated Wordcraft shared-asset whitelist.

### Delivery boundary

- This is a development APK. Ordinary installation does not confer Device Owner authority; no tablet provisioning, reset, installation or real cross-app enforcement result is claimed.
- Samsung Galaxy Tab A9+ child-only target; Android 16 / One UI 8.0 tentatively reported. Actual One UI/YouTube/system-button/reboot/parent-exit acceptance remains required.


## 2026-12-19 — Android family learning and mobile play

### Added

- Native Android development app with bundled learning assets, WebViewAssetLoader, scoped build tools, native parent PIN/recovery, optional screen pinning and parent-authorized file export.
- Local family profiles, separate saves, parent policies and actual per-answer learning history with protected JSON/CSV exports.
- Real-answer instrumentation for all 52 lesson quizzes (155 items), four Wordcraft learning modes and WORLD missions/reading; explicit whole-form duration scope.
- Configurable foreground learning intervals and bounded 1→2→4 review additions, hints, reload recovery and parent exit.
- One-click local preview/build launchers, reproducible asset inventory, APK signature/content verifier and family-runtime CI.

### Changed

- Mobile dialog actions remain in visible action trays; reading text can be enlarged to 150%; text/dialog areas permit pinch.
- BGM arrangements vary with exploration/encounter/victory/calm, with stronger rhythmic accompaniment while preserving speech priority and saved volume/mute choices.
- One canonical root service-worker policy replaces competing home registrations; Wordcraft's explicit hashed whitelist includes reviewed shared family dependencies.
- Existing anonymous game saves remain separate. Android/PWA storage does not automatically migrate. Source files, public build assets and private exports remain distinct.

### Boundaries

- No device-wide usage monitor or cross-app blocker. Correct answers finish the in-app learning gate; Android screen pinning still has its own parent/system exit.
- Debug APK, not a signed Play Store release. Physical Android gestures, TalkBack, speaker loudness and OS pinning require target-device testing.

All notable interactive-web changes are recorded here.

## 2026-12-17 — Wordcraft 1.3.1 audio balance

- Calibrated the synthesized effects and music before the compressor so the 50 effects and 10 compositions have useful output levels. Speech and the saved master volume retain their existing levels.
- Added a smooth, bounded peak limiter after the synth compressor to contain brief overloads without attenuating quiet notes or changing recorded speech.
- Initialize note envelopes at silence before scheduled starts, removing one-sample onset spikes identified in native waveform measurements.
- Added independent, persisted VFX/SFX and BGM controls, with visible percentages in Settings and the sound gallery. Existing saves receive defaults only for these new controls; intentional mute and zero values remain respected.
- Sound preview and music controls now wait for the browser to resume audio, report blocked playback, and offer an explicit recovery action for muted or zero settings. Leaving the gallery cancels a pending preview.
- Added final-output waveform measurements against the previous release for every effect and composition, including minimum useful levels, maximum-volume overlap, and clipping checks.
- Versioned the browser assets as `cinematic-audio-v2` while keeping the existing cinematic save and backup identity.

## 2026-12-17 — Wordcraft Cinematic Adventures

### Added

- 60 original voxel attack cutscenes after correct answers: 32 at level 1, 16 at level 2, 8 at level 3 and 4 at level 4, with increasing scale, camera direction and optional skip/reduced motion.
- 35 roaming monster species: 20 Uncommon, 10 Elite and 5 Boss, with biome-aware random encounters and bounded simultaneous rare spawns.
- 104 learning challenges drawn from all 52 existing lessons: one concept question and one application question per lesson. Elite and Boss encounters use these level 3–4 challenges.
- Whole-question, slow, phrase-highlighted, choice, hint and explanation reading support, with local speech recordings and visible fallback text.
- 50 original JavaScript sound effects in a retro 16-bit style and 10 softly arranged cozy compositions, with a sound library and music shuffle that avoids immediate repeats.
- Move, monster and lesson catalogues in the game book, plus progress tracking for knowledge practice and discovered attacks.

### Changed

- Correct answers apply rewards and combat impact once, including when the player skips a cutscene. Previewing an attack awards no progress.
- Speech pauses synthesized effects and music so lesson reading remains clear. The complete natural speech pack contains 2,669 recordings.
- Existing Wordcraft saves and the 1,000 word/sentence exercises continue through the release-specific backup and verified offline upgrade.
- Speech regeneration updates its matching offline integrity manifest in the same commit. Release CI verifies all 60 rendered cutscenes across six parallel groups and checks their combined coverage.

See the [Thai play guide](docs/WORDCRAFT_CINEMATIC_V1_TH.md) for controls, lesson practice, reading help and the sound library.

## 2026-07-21

### Added
- Complete interactive lesson **CIT-07 งบประมาณชุมชน ทรัพยากรสาธารณะ และการตัดสินใจอย่างโปร่งใส / Community Budgets, Public Resources and Transparent Choices**.
- Keyboard-native fictional fixed-budget allocator using a 100-unit limit, exact total checking and corrective bilingual feedback.
- OPEN framework for outlining goals and limits, publishing criteria, examining evidence/equity and noting the decision plus review date.
- Needs-versus-wants, trade-off and minority-impact review activities with no collection of real family income, addresses, health data or political preferences.
- Guarded local-only completion under `arshavin.citizenship.budget.v1` and a three-question corrective assessment.
- Exactly two print-ready A4 worksheet pages and a 60–90-minute teacher guide with answer guidance, misconceptions, accessibility alternatives, privacy/safeguarding boundaries and a four-level rubric.
- Focused dependency-free `tests/cit07-static-checks.mjs` plus expanded complete regression coverage through thirty-six lessons.
- Complete interactive lesson **MAKER-07 แม่เหล็ก แรง และการออกแบบระบบคัดแยกอย่างปลอดภัย / Magnets, Forces and Safe Sorting-System Design**.
- Keyboard-native fictional material comparison using steel, aluminium, wood and plastic with textual attraction/non-attraction evidence.
- Fair-test workflow holding magnet, starting distance and method constant while changing only the material.
- Safe three-category sorting design: responds, does not respond and uncertain/review, with explicit model limitations.
- Guarded local-only completion under `arshavin.maker.magnets.v1` and a three-question corrective assessment.
- Exactly two print-ready A4 worksheet pages and a 60–90-minute teacher guide with answer guidance, misconceptions, accessibility alternatives, magnet-ingestion/electronics/medical-device safeguards and a four-level rubric.
- Focused dependency-free `tests/maker07-static-checks.mjs` plus expanded complete regression coverage through thirty-five lessons.
- Complete interactive lesson **ENV-07 ระบบนิเวศ ความหลากหลายทางชีวภาพ และการสังเกตอย่างรับผิดชอบ / Ecosystems, Biodiversity and Responsible Observation**.
- Keyboard-native food-web activity using fictional Chiang Rai organisms with producer, consumer, decomposer and food-to-eater energy reasoning.
- Habitat-change comparison that uses evidence-limited language, repeated observation and explicit model limitations.
- CARE framework for permission and safety, avoidance of disturbance, responsible broad-area recording and limitation disclosure.
- Guarded local-only completion under `arshavin.environment.biodiversity.v1` and a three-question corrective assessment.
- Exactly two print-ready A4 worksheet pages and a 60–90-minute teacher guide with answer guidance, misconceptions, accessibility alternatives, wildlife-location safeguards and a four-level rubric.
- Focused dependency-free `tests/env07-static-checks.mjs` plus expanded complete regression coverage through thirty-four lessons.
- Complete interactive lesson **AI-07 หุ่นยนต์ เซนเซอร์ และระบบหยุดอย่างปลอดภัย / Robots, Sensors and Fail-Safe Systems**.
- Keyboard-native Input–Process–Output simulator using fictional moisture and rain signals without controlling a real pump or device.
- SAFE framework for sensing carefully, assessing uncertainty, failing safely and escalating to a responsible human.
- Stop-and-alert-human decision activity that rejects guessing, risky continuation and collection of child data when sensors fail.
- Guarded local-only completion under `arshavin.ai.robots.v1` and a three-question corrective assessment.
- Exactly two print-ready A4 worksheet pages and a 60–90-minute teacher guide with answer guidance, misconceptions, accessibility alternatives, electrical/water safety boundaries and a four-level rubric.
- Focused dependency-free `tests/ai07-static-checks.mjs` plus expanded complete regression coverage through thirty-three lessons.
- Complete interactive lesson **HB-08 ระบบประสาท สมอง ประสาทสัมผัส และข้อมูลสุขภาพที่รับผิดชอบ / Nervous System, Brain, Senses and Responsible Health Information**.
- Keyboard-native signal-path model for fictional vision, hearing and touch examples using stimulus → receptor → nerve → brain/spinal cord → response.
- Sensory-safety decision activity that rejects loudness challenges, reaction-time competition, neurological self-diagnosis and child ranking.
- Guarded local-only completion under `arshavin.humanbody.nervous.v1` and a three-question corrective assessment.
- Exactly two print-ready A4 worksheet pages and a 60–90-minute teacher guide with answer guidance, misconceptions, AAC alternatives, safeguarding boundaries and a four-level rubric.
- Focused dependency-free `tests/hb08-static-checks.mjs` plus expanded complete regression coverage through thirty-two lessons.
- Complete interactive lesson **CIT-06 กติกาสาธารณะ ความเป็นธรรม และการทบทวนการตัดสินใจ / Public Rules, Fairness and Reviewing Decisions**.
- FAIR framework for finding purpose, announcing criteria, inspecting impact and reviewing with evidence.
- Keyboard-native fictional rule inspection distinguishing transparent criteria from favouritism and identical treatment from reasonable adjustment.
- Evidence-based fictional review pathway with reasons, correction routes and adult support rather than public accusation or child-only escalation.
- Guarded local-only completion under `arshavin.citizenship.fairness.v1` and a three-question corrective assessment.
- Exactly two print-ready A4 worksheet pages and a 60–90-minute teacher guide with answer guidance, misconceptions, accessibility alternatives, safeguarding boundaries and a four-level rubric.
- Focused dependency-free `tests/cit06-static-checks.mjs` plus expanded complete regression coverage through thirty-one lessons.
- Complete interactive lesson **HB-12 โครงงานสุขภาพและร่างกายแบบบูรณาการ / Human Body and Health Capstone**.
- Keyboard-native WHOLE systems canvas and responsible health-plan workflow with corrective bilingual feedback.
- Explicit no-diagnosis, no-personal-health-record, no-body-comparison and no-forced-disclosure safeguards.
- Exactly two print-ready A4 worksheet pages and a 60–90-minute teacher guide with answer guidance, accessibility alternatives, safeguarding gate and four-level rubric.
- Focused `tests/hb12-static-checks.mjs` and final complete regression coverage.

### Changed
- Homepage now lists all fifty-two lessons and clears all fifty-two known local progress keys.
- Shared learning shell reports progress across all fifty-two lessons.
- Service-worker cache advanced to `arshavin-grade4-v53` and precaches all HB-12 lesson, script, worksheet and guide assets.
- Complete static regression manifest advanced to fifty-two lessons, one hundred four A4 sheets and fifty-one complete guides.
- GitHub Actions runs complete and focused suites through HB-12 and uploads exact log evidence before enforcement.
- Completion counters advanced to 52/52 lessons, 104/104 A4 sheets and 51 complete teacher guides.
- All five Grade 4 subject sequences are complete at source level.
- Next executable increment advanced to end-to-end deployment-readiness QA.

### Safety, accessibility and privacy
- CIT-07 uses native radio controls and buttons with fieldsets, legends and focusable polite live feedback; no drag-only dependency or timer.
- CIT-07 uses fictional budgets and public-resource choices only and does not collect family income, addresses, health information, political preferences, real petitions or learner rankings.
- CIT-07 requires adult-supported participation for any real concern and separates majority preference from accessibility and minority-impact review.
- Browser, assistive-technology, device, GitHub Pages, offline-runtime and physical-print verification remain pending until exact evidence is available.
- MAKER-07 uses native select, radio controls and buttons with fieldsets, legends and focusable polite live feedback; no drag-only dependency or timer.
- MAKER-07 defaults to fictional data and screen/card activity; optional real materials are large, weak, clean and adult-checked.
- MAKER-07 prohibits small/high-powered magnets, mouth/nose/ear proximity, damaged magnets, electronics proximity and unreviewed use near implanted medical devices.
- ENV-07 uses native select, radio controls and buttons with fieldsets, legends and focusable polite live feedback; no drag-only dependency or timer.
- All ENV-07 examples are fictional; no precise wildlife or nest locations, personal addresses, learner tracking or remote data collection are used.
- No fieldwork is required; optional real observation requires adult permission and supervision and prohibits night search, water entry, climbing, capture, feeding and specimen collection.
- AI-07 uses native selects, radio controls and buttons with fieldsets, legends and focusable polite live feedback; no drag-only dependency or timer.
- All AI-07 cases are fictional; the lesson does not connect to cameras, microphones, location services, pumps, mains electricity or learner profiles.
- Missing or conflicting sensor readings produce a stop-and-alert-human result rather than guessing or continuing a risky action.
- HB-08 uses native select, radio and button controls with fieldsets, legends and focusable polite live feedback; no drag-only dependency, timer or reaction-time ranking.
- All HB-08 cases are fictional; the lesson does not collect symptoms, diagnoses, medicines, sensory scores, school scores or family-health information.
- Sudden sensory change, severe headache, fainting, seizure, weakness, confusion or head injury routes to a trusted adult and health professional without public disclosure.
- CIT-06 uses native radio and button controls with fieldsets, legends and focusable polite live feedback; no drag-only dependency or timer.
- CIT-06 cases are fictional and do not collect real disputes, names, scores, health, disability, family information or political opinions.
- HB-12 uses native select, checkbox, radio and button controls with fieldsets, legends and focusable polite live feedback; no drag-only dependency, timer or body-ranking activity.
- HB-12 uses fictional scenarios and aggregate educational evidence only; it does not diagnose, collect personal health records, compare bodies or force disclosure.

## 2026-07-20

### Added
- Complete interactive lesson **MAKER-06 แรงเสียดทาน พื้นผิว และการออกแบบการเคลื่อนที่ที่ปลอดภัย / Friction, Surfaces and Safer Motion Design**.
- Keyboard-native fictional comparison of clean smooth sheet, woven cloth and textured paper with textual relative-friction and motion feedback.
- Fair-test workflow holding object, start point and initial push constant while changing only surface.
- Controlled-motion design activity that rejects speed contests, high ramps and absolute “fastest is best” conclusions.
- Guarded local-only completion under `arshavin.maker.friction.v1` and a three-question corrective assessment.
- Exactly two print-ready A4 worksheet pages and a 60–90-minute teacher guide with answer guidance, misconceptions, accessibility alternatives, safety boundaries and a four-level rubric.
- Focused dependency-free `tests/maker06-static-checks.mjs` plus expanded complete regression coverage through thirty lessons.
- Complete interactive lesson **ENV-06 ภูมิอากาศ สภาพอากาศ และการเตรียมพร้อมอย่างรับผิดชอบ / Climate, Weather and Responsible Preparedness**.
- Complete interactive lesson **HB-07 ระบบขับถ่าย ไต และสมดุลน้ำ / Excretion, Kidneys and Water Balance**.
- Complete interactive lesson **CIT-05 ชุมชน หน่วยงานสาธารณะ และการมีส่วนร่วมอย่างรับผิดชอบ / Community Institutions and Responsible Participation**.
- Complete interactive lesson **MAKER-05 วัสดุ สมบัติ และการเลือกใช้อย่างรับผิดชอบ / Materials, Properties and Responsible Selection**.
- Complete interactive lesson **ENV-05 พลังงานในบ้าน ประสิทธิภาพ และการตัดสินใจอย่างรับผิดชอบ / Household Energy, Efficiency and Responsible Choices**.
- Complete interactive lesson **AI-05 การตัดสินใจของ AI ความมั่นใจ และการส่งต่อให้มนุษย์ / AI Decisions, Confidence and Human Escalation**.
- Complete interactive lesson **HB-06 ระบบย่อยอาหาร สารอาหาร และข้อมูลอาหารที่รับผิดชอบ / Digestion, Nutrients and Responsible Food Information**.
- Complete interactive lesson **CIT-04 การสื่อสารเมื่อเห็นต่างและการแก้ความขัดแย้งอย่างสันติ / Disagreement, Dialogue and Peaceful Conflict Resolution** and its full deliverable set.
- Complete interactive lesson **MAKER-04 โครงสร้าง รูปทรง และความแข็งแรง / Structures, Shapes and Strength** and its full deliverable set.
- Complete interactive lesson **ENV-04 ขยะ หลัก 5R และการออกแบบระบบลดของเสีย / Waste, the 5Rs and Designing a Lower-Waste System** and its full deliverable set.
- Complete interactive lesson **AI-04 รูปแบบ คุณลักษณะ และกรณีที่กฎใช้ไม่ได้ / Patterns, Features and Edge Cases** and its full deliverable set.
- Complete interactive lesson **HB-05 ระบบไหลเวียนเลือด หัวใจ และการดูแลอย่างปลอดภัย / Circulation, the Heart and Safer Care** and its full deliverable set.
- Complete interactive lesson **CIT-03 สื่อ ข่าวสาร และการตรวจสอบหลักฐาน / Media, Public Information and Evidence Checking** and its full deliverable set.
- Complete interactive lesson **MAKER-03 ล้อ เพลา และการออกแบบการเคลื่อนไหว / Wheels, Axles and Designing Motion** and its full deliverable set.
- Complete interactive lesson **ENV-03 ดิน การชะล้าง และการอนุรักษ์ดิน / Soil, Erosion and Conservation** and its full deliverable set.
- Complete interactive lesson **AI-03 แบบจำลองเรียนรู้จากข้อมูลและอคติ / Learning from Data and Bias** and its full deliverable set.
- Complete interactive lesson **HB-04 การหายใจ การแลกเปลี่ยนก๊าซ และอากาศที่ปลอดภัยกว่า / Breathing, Gas Exchange and Safer Air** and its full deliverable set.
- Complete interactive lesson **CIT-02 ชุมชน กติกา และการตัดสินใจร่วมกัน / Community, Rules and Shared Decisions** and its full deliverable set.
- Complete interactive lesson **MAKER-02 รอก เฟือง และการส่งผ่านแรง / Pulleys, Gears and Transferring Force** and its full deliverable set.

### Changed
- Homepage, shared shell, offline cache and static regression were expanded through thirty lessons.
- GitHub Actions runs complete and focused suites and uploads exact log evidence before enforcement.
- Completion counters advanced to 30/52 lessons, 60/104 A4 sheets and 29 teacher guides.

### Safety, accessibility and privacy
- No account, analytics, advertising, upload, public chat, third-party runtime script or remote child-data collection.
- Maker activities use fictional data and clean lightweight adult-prepared materials with explicit safety boundaries.
- Browser, assistive-technology, device, GitHub Pages, offline-runtime and physical-print verification remain pending until exact evidence is available.

## 2026-07-19

### Added
- Responsive bilingual Grade 4 homepage and privacy-first local progress controls.
- Complete interactive lessons HB-01, AI-01, ENV-01, MAKER-01 and CIT-01 with printable worksheets and offline integration.
- Reusable `assets/js/learning-shell.js`, dependency-free `tests/static-checks.mjs`, and GitHub Actions static QA workflow.
- Complete interactive lesson HB-02 with joint explorer, posture/backpack decisions, A4 worksheet and teacher guide.
- Complete interactive lesson HB-03 with muscle/recovery learning activities.

### Changed
- Corrected the HB-02 health-boundary wording; GitHub Actions passed and PR #1 was squash-merged.
- Homepage, shell, offline cache and static checks expanded through seven lessons.

### Safety, accessibility and privacy
- No account, analytics, advertising, upload, chat, third-party runtime script or remote child-data collection.
- Storage is guarded; browser/device, assistive-technology, GitHub Pages, offline-runtime and physical-print verification remain pending.


## 2026-11-02

### Changed
- Replaced the lesson-page 52-item global catalogue with compact Home/Previous/Next navigation so learners reach lesson content immediately on mobile and desktop.
- Added per-lesson Large-print worksheet PDF and Teacher Guide links to the shared lesson shell.
- Added a shared A4 worksheet print contract with 22pt student body text and Grade-5-sized handwriting space for the Grade 4 curriculum.
- Normalized all 52 worksheet sources to script-free printable HTML and removed browser-print controls from printable source content.
- Completed teacher guides to 52/52, including a new HB-01 Sleep teacher guide and explicit support for developing writers/accessibility across legacy guides.
- Added 52 canonical lesson PDF packs (232 A4 pages total) and 5 subject-level worksheet bundle PDFs.
- Added five subject “Download all worksheets” links to the Pixel Adventure homepage.
- Advanced offline cache to v55; PDFs are cached after first request rather than forced into initial install precache.

### Print reliability
- Canonical printing uses pre-rendered PDF with browser header/footer disabled during generation; student pages do not intentionally include date/time, URL, build SHA, or web UI chrome.
- Browser HTML print remains a fallback, not the canonical print path.


## 2026-11-08 — Explicit A4 worksheet correction
- Rebuilt 52 lesson PDFs and five subject bundles from 509 explicitly authored pages; HB-11 uses seven whole activity pages.
- Restored omitted instructions/safety boundaries and the Maker trial table; added baseline-content preservation checks.
- Corrected response table writing space, blank continuation pages and meaningful occupancy validation; bundled Thai font and advanced offline cache to v56.
- PR checks validate committed PDF/source equality and render every PDF page for visual evidence; PDF rebuilds no longer rewrite authored sources automatically.
