# ARSHAVIN WORLD · Grade 4
Playable first vertical slice extended to all 52 existing lesson IDs in five zones. Original lessons, 104 worksheets, PDF files and progress storage remain unchanged. New save key: arshavin.world.v1.

## Play
Open world/index.html over HTTP(S) (e.g. the site's normal GitHub Pages deployment after review). Desktop: WASD/arrows, E, B; mobile: on-screen buttons. Explore on foot or choose a station in the journal. Complete missions, mine wood/stone, place blocks, craft houses and crystal beacons. Replay does not duplicate rewards. A scoped service worker caches the five game assets after first online load; linked lesson pages are not part of that cache. No account or personal information.

## Adaptation of Game-Anything
Inspiration: https://github.com/HKUDS/Game-Anything (MIT upstream). This implementation is original and does not import the ga harness. The learning goal is encoded as a task and deterministic state transition. Each station gives immediate feedback, optional concept hints, retry and links to its source lesson. Four reusable mechanics: sequence assembly, sorting, budget/constraint planning, parameter tuning. 15 order, 15 sort, 16 plan, 6 tune missions. Not 52 individually animated simulations. Simulated scores are teaching abstractions, not empirical health/environment measurements. Thai-first UI with English lesson labels; full translation is pending. Not formal assessment of mastery.

## QA
- Content/coverage: exact original IDs and links, teacher review of full learning objectives still required.
- Rule integrity: deterministic success/failure/retry, every challenge has a verified solution.
- Runtime: browser end-to-end test on desktop and mobile dimensions.
- Onboarding: simple tutorial text and fast travel, needs child playtest.
- Presentation/accessibility: keyboard and touch alternatives, focus outlines; visual/assistive tech review still required.
- Safety/privacy: no trackers/account, no personal health data, no external agent service; review wording before release.

Run `node --test tests/world.test.mjs` then `npm ci && npx playwright install chromium && node tests/world-browser.mjs` at repo root. Agent test harness: `window.ArshavinGame.observe()` and `act({type:"travel",id:"MAKER-01"})`, `act({type:"quest",action:{type:"choose",index:3}})`, `act({type:"submit"})`; same UI rules. This is a local automation interface, not a compatible Game-Anything RL server.

## Before release
Playtest first two minutes with the child and parent, then full missions, iterate art/UX and subject-specific simulations. Do not mark as production quality until browser CI and curriculum review pass. Keep the existing site as fallback.
