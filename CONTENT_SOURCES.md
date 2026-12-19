# CONTENT SOURCES

## 2026-12-20 — Managed Android screen allowance and learning gate

Primary platform sources reviewed for the Device Owner implementation (20 December 2026, Asia/Bangkok):

1. Android Developers — DeviceAdminService: https://developer.android.com/reference/android/app/admin/DeviceAdminService — API 26 system binding for a device/profile owner, implicit broadcast reception, process loss and rebinding limits. Supports the background management component, not a guarantee of exact timing on Samsung hardware.
2. Android Developers — Lock task mode: https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode — DPC allowlisting, managed locking versus user-exitable screen pinning, keyguard preconditions and activity-owned stop behavior.
3. Android Developers — Dedicated devices overview: https://developer.android.com/work/dpc/dedicated-devices — fully managed deployment and separate provisioning. No device reset/enrollment is performed by the app or this build run.
4. AOSP Android 16 — BackgroundActivityStartController: https://android.googlesource.com/platform/frameworks/base/+/android16-release/services/core/java/com/android/server/wm/BackgroundActivityStartController.java — explicit Device Owner background-start exemption. This informs architecture; actual One UI background launch remains a target-device test.
5. Android Developers — KeyguardManager: https://developer.android.com/reference/android/app/KeyguardManager — secure keyguard still requires system credentials. The learning gate does not replace or bypass the Android passcode.
6. Android Developers — PowerManager: https://developer.android.com/reference/android/os/PowerManager — interactive screen state used with keyguard state and monotonic elapsed time. Unknown observation gaps are recorded, not treated as measured usage.

The device model and child-only usage come from the parent. Android 16 / One UI 8.0 is tentative until read from the tablet. The 104-question bank is an exact deterministic projection of existing lesson-derived Wordcraft content; its 624 spoken text references reuse 620 existing nonempty MP3 files. The bounded 1→2→4 review additions are a configurable product rule, not evidence of a superior teaching method. New tests distinguish compiled native policy behavior, browser transport mocks, real local MP3 playback and unperformed physical-device acceptance.


## 2026-12-19 — Android, local learning evidence and mobile accessibility

Primary platform documentation used for this implementation (accessed 2026-12-19):

1. Android Developers — Lock task mode: https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode — distinguish user-exitable screen pinning from DPC-allowlisted managed locking. No automatic provisioning is included.
2. Android Developers — Load in-app content / WebViewAssetLoader: https://developer.android.com/develop/ui/views/layout/webapps/load-local-content — bundled HTTPS-origin content, same-origin resources and offline delivery.
3. Android Developers — Access native APIs with JavaScript bridge: https://developer.android.com/develop/ui/views/layout/webapps/native-api-access-jsbridge — exact-origin WebMessage listener, main-frame validation, narrow commands and parent authorization.
4. Android Developers — UsageStatsManager: https://developer.android.com/reference/android/app/usage/UsageStatsManager — device usage access is distinct from an in-app timer; this implementation does not request that permission or claim cross-app enforcement.
5. Android Developers — Restrictions on starting activities from the background: https://developer.android.com/guide/components/activities/background-starts — an ordinary app cannot assume it can present a blocking activity over other apps.
6. MDN — touch-action: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action — permit native page pinch in text/dialog regions while game movement regions handle their own gestures.
7. W3C — WCAG 2.2: https://www.w3.org/TR/WCAG22/ — native controls, keyboard focus, readable feedback, reflow and reduced motion; no full WCAG certification is claimed.

The review bank reuses the existing 104 curriculum-linked questions and the 52 lesson-level source lists. The 1→2→4 bounded review rule, retention limits and parent escape are product decisions, not claims about a proven pedagogical or clinical treatment. Reports describe observed submissions and assistance; they do not diagnose learning disorders or infer sensitive traits.

All sources below were accessed on 2026-07-19 unless another date is stated.

## HB-01 — Sleep for a Ready Brain
1. CDC — About Sleep: https://www.cdc.gov/sleep/about/index.html
2. CDC — Sleep and Health: https://www.cdc.gov/physical-activity-education/staying-healthy/sleep.html
3. American Academy of Sleep Medicine — Child Sleep Duration Health Advisory: https://aasm.org/advocacy/position-statements/child-sleep-duration-health-advisory/
4. W3C — WCAG 2.2: https://www.w3.org/TR/WCAG22/
5. MDN — Using Service Workers: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers

## HB-02 — Bones, Joints and Safer Posture
1. NIAMS/NIH — Educational Resources for Students and Teachers: https://www.niams.nih.gov/health-topics/educational-resources
2. NIAMS/NIH — Health Lesson: Learning About Joints: https://www.niams.nih.gov/health-topics/educational-resources/health-lesson-learning-about-joints
3. NIAMS/NIH — Kids and Their Bones: https://www.niams.nih.gov/health-topics/kids-and-their-bones
4. American Academy of Pediatrics — Backpack Safety: https://www.healthychildren.org/English/safety-prevention/at-play/Pages/backpack-safety.aspx

## HB-03 — Muscles, Rest and Age-Appropriate Movement
1. NIAMS/NIH — Health Lesson: Learning About Muscles: https://www.niams.nih.gov/health-topics/educational-resources/health-lesson-learning-about-muscles
2. NIAMS/NIH — Educational Resources for Students and Teachers: https://www.niams.nih.gov/health-topics/educational-resources
3. CDC — Child Activity: An Overview: https://www.cdc.gov/physical-activity-basics/guidelines/children.html
4. CDC — Physical Activity Guidelines for School-Aged Children and Adolescents: https://www.cdc.gov/physical-activity-education/guidelines/index.html
5. WHO Europe — Physical activity recommendations: https://www.who.int/europe/news-room/fact-sheets/item/physical-activity

## HB-04 — Breathing, Gas Exchange and Safer Air
1. NIH/NHLBI — How the Lungs Work: https://www.nhlbi.nih.gov/health/lungs
2. WHO — Ambient outdoor air pollution: https://www.who.int/news-room/fact-sheets/detail/ambient-(outdoor)-air-quality-and-health
3. WHO — Children’s environmental health: https://www.who.int/health-topics/children-environmental-health
4. WHO — Health effects of air pollution: https://www.who.int/publications/i/item/B09563
5. กรมอนามัย — PM2.5 และสุขภาพเด็ก: https://multimedia.anamai.moph.go.th/help-knowledgs/heath_me_38_pm2-5_1/
6. W3C — WCAG 2.2: https://www.w3.org/TR/WCAG22/

## HB-05 — Circulation, the Heart and Safer Care
1. NIH/NHLBI — How the Heart Works: The Heart (accessed 2026-07-20): https://www.nhlbi.nih.gov/health/heart
2. NIH/NHLBI — How Blood Flows through the Heart (updated 2025-06-25; accessed 2026-07-20): https://www.nhlbi.nih.gov/health/heart/blood-flow
3. NIH/NHLBI — What the Heart Looks Like (accessed 2026-07-20): https://www.nhlbi.nih.gov/health/heart/anatomy
4. NIH/NHLBI — How the Heart Beats (updated 2025-06-25; accessed 2026-07-20): https://www.nhlbi.nih.gov/health/heart/heart-beats
5. WHO — Physical activity (published 2024-06-26; accessed 2026-07-20): https://www.who.int/news-room/fact-sheets/detail/physical-activity
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/

## HB-06 — Digestion, Nutrients and Responsible Food Information
1. NIDDK/NIH — Your Digestive System & How it Works (accessed 2026-07-20): https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works — supports the digestive tract, helper organs, peristalsis, digestion, small-intestine nutrient absorption and large-intestine water absorption.
2. U.S. FDA — How to Understand and Use the Nutrition Facts Label (accessed 2026-07-20): https://www.fda.gov/food/nutrition-facts-label/how-understand-and-use-nutrition-facts-label — supports checking serving information and reading multiple label elements in context.
3. U.S. FDA — Serving Size on the Nutrition Facts Label (accessed 2026-07-20): https://www.fda.gov/food/nutrition-facts-label/serving-size-nutrition-facts-label — supports starting with serving size and servings per container and clarifies that serving size is not a recommendation of how much to eat.
4. WHO — Healthy diet (published 2026-01-26; accessed 2026-07-20): https://www.who.int/news-room/fact-sheets/detail/healthy-diet — supports adequacy, balance, moderation and diversity while noting that healthy dietary patterns vary by age, context and culture.
5. WHO and FAO — What are healthy diets? Joint statement (published 2024-10-24; accessed 2026-07-20): https://www.who.int/publications/i/item/9789240101876 — supports evidence-based, context-sensitive food information rather than one-number or one-food claims.
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/ — supports keyboard-native controls, visible labels, textual feedback and non-drag alternatives.

## AI-01 — Fact, Opinion or Check?
1. UNESCO — AI Competency Framework for Students: https://www.unesco.org/en/articles/ai-competency-framework-students
2. OECD and European Commission — Empowering Learners for the Age of AI: https://www.oecd.org/en/publications/empowering-learners-for-the-age-of-ai_65cd27d4-en.html
3. UNICEF Innocenti — Digital misinformation/disinformation and children: https://www.unicef.org/innocenti/reports/digital-misinformation-disinformation-and-children
4. OECD — The OECD Truth Quest Survey: https://www.oecd.org/en/publications/the-oecd-truth-quest-survey_92a94c0f-en.html
5. UNICEF — Digital literacy for children: https://www.unicef.org/innocenti/documents/digital-literacy-children-10-things-you-need-know

## AI-02 — Personal Data, Digital Footprints and Consent
1. UNICEF Parenting — Online privacy checklist for parents: https://www.unicef.org/parenting/child-care/online-privacy
2. UNICEF Child Rights and Business — Children and online privacy: https://www.unicef.org/childrightsandbusiness/reports/children-and-online-privacy
3. UNICEF — Policy on Personal Data Protection: https://www.unicef.org/learningpassport/unicef-policy-personal-data-protection-annex
4. UNICEF Innocenti — Children’s rights-by-design standard: https://www.unicef.org/innocenti/reports/childrens-rights-design-standard-data-use-tech-companies
5. UNESCO — Guidance for generative AI in education and research: https://www.unesco.org/en/articles/guidance-generative-ai-education-and-research

## AI-03 — Learning from Data and Bias
1. UNESCO — AI Competency Framework for Students: https://www.unesco.org/en/articles/ai-competency-framework-students
2. UNICEF Innocenti — Guidance on AI and children, version 3.0: https://www.unicef.org/innocenti/reports/policy-guidance-ai-children
3. UNICEF Digital Impact — Child-Centric AI: https://www.unicef.org/digitalimpact/stories/child-centric-ai
4. UNICEF Innocenti — Generative AI: Risks and opportunities for children: https://www.unicef.org/innocenti/generative-ai-risks-and-opportunities-children
5. W3C — WCAG 2.2: https://www.w3.org/TR/WCAG22/

## AI-04 — Patterns, Features and Edge Cases
1. UNESCO — AI Competency Framework for Students (updated 2026-01-16; accessed 2026-07-20): https://www.unesco.org/en/articles/ai-competency-framework-students
2. UNICEF Innocenti — Guidance on AI and children, version 3.0 (accessed 2026-07-20): https://www.unicef.org/innocenti/reports/policy-guidance-ai-children
3. Google for Developers — Machine Learning Crash Course: Training Sets and Test Sets (accessed 2026-07-20): https://developers.google.com/machine-learning/crash-course/DPE/tp-il-training-and-test-sets
4. Google for Developers — Datasets: Dividing the Original Dataset (updated 2025; accessed 2026-07-20): https://developers.google.com/machine-learning/crash-course/overfitting/dividing-datasets
5. Google for Developers — Datasets, Generalization and Overfitting (accessed 2026-07-20): https://developers.google.com/machine-learning/crash-course/overfitting
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/

## AI-05 — AI Decisions, Confidence and Human Escalation
1. UNESCO — AI Competency Framework for Students (updated 2026-01-16; accessed 2026-07-20): https://www.unesco.org/en/articles/ai-competency-framework-students — supports human-centred judgement, ethics, critical evaluation of AI solutions and responsible AI system design.
2. UNICEF Innocenti — Guidance on AI and children, version 3.0 (accessed 2026-07-20): https://www.unicef.org/innocenti/reports/policy-guidance-ai-children — supports oversight, safety, fairness, privacy, transparency, explainability and accountability for children.
3. UNICEF Digital Impact — UNICEF AI Strategy 2025–2030: AI for Every Child (accessed 2026-07-20): https://www.unicef.org/digitalimpact/unicef-ai-strategy-2025-2030-ai-every-child — supports human oversight, transparency, explainability, accountability and child-rights guardrails.
4. UNICEF Innocenti — How to design AI for children (accessed 2026-07-20): https://www.unicef.org/innocenti/stories/how-to-design-ai-for-children — supports clear explanation that qualified humans remain responsible for consequential assessments.
5. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/ — supports keyboard operation, labelled controls, visible focus and non-drag alternatives.

## ENV-01 — Read the Air, Choose a Safer Action
1. กรมอนามัย — ฝุ่น PM2.5 กับสุขภาพเด็กไทย: https://multimedia.anamai.moph.go.th/help-knowledgs/heath_me_38_pm2-5_1/
2. กรมอนามัย — คำแนะนำผู้ปกครองและเด็กเมื่อค่าฝุ่นสูง: https://anamai.moph.go.th/th/news-anamai/44705
3. กรมอนามัย — การป้องกันเด็กจาก PM2.5 และสังเกตอาการ: https://www.anamai.moph.go.th/th/news-anamai/44903
4. WHO — Health consequences of air pollution: https://www.who.int/news/item/25-06-2024-what-are-health-consequences-of-air-pollution-on-populations
5. WHO — Ambient outdoor air pollution: https://www.who.int/news-room/fact-sheets/detail/ambient-%28outdoor%29-air-quality-and-health
6. AirNow.gov — Student Air Pollution and Health: https://www.airnow.gov/education/students/air-pollution-and-health/

## ENV-02 — Water, the Water Cycle and Responsible Use
1. USGS — Water Cycle: https://www.usgs.gov/special-topics/water-science-school/water-cycle
2. USGS — Water Cycle Diagrams for Kids: https://www.usgs.gov/water-science-school/science/water-cycle-diagrams
3. NASA GPM — The Water Cycle: https://gpm.nasa.gov/education/water-cycle
4. UN-Water — Water and Sustainable Development: https://www.unwater.org/water-facts/water-and-sustainable-development
5. กรมทรัพยากรน้ำ: https://www.dwr.go.th/

## ENV-03 — Soil, Erosion and Soil Conservation
1. กรมพัฒนาที่ดิน — สถานภาพการชะล้างพังทลายของดินในประเทศไทย: https://e-library.ldd.go.th/library/flip/bib10329f/files/basic-html/page21.html
2. กรมพัฒนาที่ดิน — ชุดข้อมูลการชะล้างพังทลายของดิน: https://lddcatalog.ldd.go.th/dataset/lpd06
3. กรมพัฒนาที่ดิน — มาตรการอนุรักษ์ดินและน้ำ: https://lddnews.ldd.go.th/page_pr_dt?ID=22
4. กรมพัฒนาที่ดิน — ระบบอนุรักษ์ดินและน้ำพื้นที่เสี่ยง จังหวัดเชียงราย: https://lddnews.ldd.go.th/page_executive_dt?ID=1809
5. USGS — Soils: https://www.usgs.gov/publications/soils
6. W3C — WCAG 2.2: https://www.w3.org/TR/WCAG22/

## ENV-04 — Waste, the 5Rs and Designing a Lower-Waste System
1. US EPA — Sustainable Materials Management hierarchy (accessed 2026-07-20): https://www.epa.gov/smm/sustainable-materials-management-non-hazardous-materials-and-waste-management-hierarchy
2. US EPA — What You Can Do About Climate Change: Waste (accessed 2026-07-20): https://www.epa.gov/climate-change/what-you-can-do-about-climate-change-waste
3. US EPA — Reducing and Reusing Basics (updated 2026-06-22; accessed 2026-07-20): https://www.epa.gov/recycle/reducing-and-reusing-basics
4. UNEP — Waste Pollution 101 (accessed 2026-07-20): https://www.unep.org/interactives/beat-waste-pollution/
5. UNEP — Zero Waste 101 (accessed 2026-07-20): https://www.unep.org/interactives/zero-waste-101/
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/

## ENV-05 — Household Energy, Efficiency and Responsible Choices
1. Electricity Generating Authority of Thailand (EGAT) — New Label No.5 energy-efficiency label (published 2026-01-30; accessed 2026-07-20): https://www.egat.co.th/home/20260130-art01/ — supports standardized efficiency information and product comparison.
2. EGAT — Label No.5 project (accessed 2026-07-20): https://labelno5.egat.co.th/home/labelno5/ — supports the energy-efficiency criteria and consumer-information programme.
3. EGAT — Electricity safety and energy saving for everyone (published 2023-02-20; accessed 2026-07-20): https://www.egat.co.th/home/save-energy-for-all-20230220/ — supports dry-hand use, equipment inspection, standards and safe operation.
4. EGAT — 3 อ. energy-conservation strategy and matching appliance size/use duration (published 2022-06-22; accessed 2026-07-20): https://www.egat.co.th/home/20220622-mis01/ — supports suitable sizing, use-time awareness and behaviour/system choices.
5. Ministry of Energy, Nan Provincial Energy Office — Saving energy at home (published 2023-01-23; accessed 2026-07-20): https://nan.energy.go.th/th/news/5446 — supports practical household energy-saving choices.
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/ — supports keyboard operation, labelled controls, visible focus and non-drag alternatives.

## MAKER-01 — Levers Make Work Easier
1. OpenStax Physics — 9.3 Simple Machines: https://openstax.org/books/physics/pages/9-3-simple-machines
2. OpenStax College Physics — 9.5 Simple Machines: https://openstax.org/books/college-physics/pages/9-5-simple-machines
3. NASA — STEMonstrations: Simple Machines: https://www.nasa.gov/stem-content/stemonstrations-simple-machines/
4. NASA Glenn — Simple Machines Resource Chart: https://www.grc.nasa.gov/www/k-12/Summer_Training/KaeAvenueES/Resource_Chart.html

## MAKER-02 — Pulleys, Gears and Transferring Force
1. OpenStax Physics — 9.3 Simple Machines: https://openstax.org/books/physics/pages/9-3-simple-machines
2. OpenStax College Physics — 9.5 Simple Machines: https://openstax.org/books/college-physics/pages/9-5-simple-machines
3. TeachEngineering — Pulleys and Gears educational resources: https://www.teachengineering.org/
4. Exploratorium Science Snacks — Gears: https://www.exploratorium.edu/snacks/gears
5. W3C — WCAG 2.2: https://www.w3.org/TR/WCAG22/

## MAKER-03 — Wheels, Axles and Designing Motion
1. OpenStax Physics — 9.3 Simple Machines (accessed 2026-07-20): https://openstax.org/books/physics/pages/9-3-simple-machines
2. OpenStax Physics — Chapter 9 Key Equations (accessed 2026-07-20): https://openstax.org/books/physics/pages/9-key-equations
3. TeachEngineering — Engineering: Simple Machines (Grade 4; accessed 2026-07-20): https://www.teachengineering.org/lessons/view/cub_simple_lesson01
4. TeachEngineering — Let’s Move It! (accessed 2026-07-20): https://www.teachengineering.org/lessons/view/cub_simple_lesson03
5. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/

## MAKER-04 — Structures, Shapes and Strength
1. TeachEngineering — Race to the Top! Modeling Skyscrapers (Grade 4; accessed 2026-07-20): https://www.teachengineering.org/activities/view/ucd_kapablocks_activity1
2. TeachEngineering — Triangles & Trusses (accessed 2026-07-20): https://www.teachengineering.org/lessons/view/cub_trusses_lesson01
3. TeachEngineering — Polygons, Angles and Trusses, Oh My! (accessed 2026-07-20): https://www.teachengineering.org/lessons/view/cub_polygons_angles_trusses_lesson01
4. TeachEngineering — History and Testing Shapes of Strength for Buildings (accessed 2026-07-20): https://www.teachengineering.org/activities/view/cub_intro_lesson01_activity1
5. OpenStax Physics — 9.3 Simple Machines (accessed 2026-07-20): https://openstax.org/books/physics/pages/9-3-simple-machines
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/

## MAKER-05 — Materials, Properties and Responsible Selection
1. NIST — Materials (accessed 2026-07-20): https://www.nist.gov/materials — supports material characterization, measurement and the need for evidence-based property comparison.
2. NIST — Measurement Methods for Materials Properties: Elasticity (accessed 2026-07-20): https://www.nist.gov/publications/measurement-methods-materials-properties-elasticity — supports controlled bending, tension, compression and repeated measurement of elastic behavior.
3. NIST — Synchrotron Measurement Science and Technology: Enabling Next-Generation Materials Innovation (accessed 2026-07-20): https://www.nist.gov/property-fieldsection/synchrotron-measurement-science-and-technology-enabling-next-generation — supports relationships among structure, composition, strength, flexibility and performance.
4. OpenStax University Physics Volume 1 — 12.3 Stress, Strain, and Elastic Modulus (accessed 2026-07-20): https://openstax.org/books/university-physics-volume-1/pages/12-3-stress-strain-and-elastic-modulus — supports material-dependent deformation and the distinction between rigid, brittle and elastic behavior.
5. UNEP — Circularity (accessed 2026-07-20): https://www.unep.org/topics/finance-and-economic-transformations/scp-and-circularity/circularity — supports reduce-by-design and value-retention through reuse, repair, repurpose and recycling.
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/ — supports keyboard operation, visible labels, focus and non-drag alternatives.

## CIT-01 — Rights, Responsibilities and Digital Kindness
1. UNICEF — Convention on the Rights of the Child: https://www.unicef.org/child-rights-convention/convention-text
2. UNICEF — Children’s version: https://www.unicef.org/child-rights-convention/convention-text-childrens-version
3. UNICEF Digital Education — Online Safety and Data Protection: https://www.unicef.org/digitaleducation/online-safety-and-data-protection
4. UNICEF — Keeping Children Safe Online: https://www.unicef.org/documents/keeping-children-safe-online
5. Council of Europe — Digital Citizenship Education: https://www.coe.int/en/web/education/digital-citizenship-education
6. Council of Europe — Digital Citizenship Education Handbook: https://book.coe.int/en/human-rights-democratic-citizenship-and-interculturalism/7852-digital-citizenship-education-handbook.html

## CIT-02 — Community, Rules and Shared Decisions
1. UNICEF — Convention on the Rights of the Child, Article 12: https://www.unicef.org/child-rights-convention/convention-text
2. UNICEF Innocenti — Why participation matters: https://www.unicef.org/innocenti/reports/why-participation-matters
3. UNESCO — Global Citizenship Education: Topics and Learning Objectives: https://unesdoc.unesco.org/ark:/48223/pf0000232993
4. UNESCO Bangkok/APCEIU — GCED handbooks: https://bangkok.unesco.org/content/global-citizenship-education-gced-handbooks-teachers-parents-and-communities
5. สำนักงานเลขาธิการสภาผู้แทนราษฎร: https://www.parliament.go.th/
6. W3C — WCAG 2.2: https://www.w3.org/TR/WCAG22/

## CIT-03 — Media, Public Information and Evidence Checking
1. UNESCO — Media and Information Literacy (updated 2026-06-26; accessed 2026-07-20): https://www.unesco.org/en/ami
2. UNESCO — Do you trust what you watch or read? (accessed 2026-07-20): https://www.unesco.org/en/articles/do-you-trust-what-you-watch-or-read
3. UNICEF Innocenti — Digital misinformation/disinformation and children (accessed 2026-07-20): https://www.unicef.org/innocenti/reports/digital-misinformation-disinformation-and-children
4. Council of Europe — Media and Information Literacy (accessed 2026-07-20): https://www.coe.int/en/web/education/media-and-information-literacy
5. Council of Europe — Digital Citizenship Education Planner (published 2026-03-12; accessed 2026-07-20): https://www.coe.int/en/web/education/-/new-isbn-publication-dce-planner-3
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/

## CIT-04 — Disagreement, Dialogue and Peaceful Conflict Resolution
1. UNESCO — Mainstreaming social and emotional learning in education systems: policy guide (published 2024-10-15; updated 2026-06-22; accessed 2026-07-20): https://www.unesco.org/en/articles/mainstreaming-social-and-emotional-learning-education-systems-policy-guide
2. UNICEF Parenting — How to communicate effectively with your young child (accessed 2026-07-20): https://www.unicef.org/parenting/child-care/9-tips-for-better-communication
3. Council of Europe — Effective participation in a culture of democracy in a diverse school context (accessed 2026-07-20): https://www.coe.int/en/web/learning-resources/-/effective-participation-in-a-culture-of-democracy-in-a-diverse-school-context
4. Council of Europe — Competences for Democratic Culture (accessed 2026-07-20): https://www.coe.int/en/web/education/competences-for-democratic-culture
5. Council of Europe Charter on Education for Democratic Citizenship and Human Rights Education (accessed 2026-07-20): https://www.coe.int/en/web/compass/council-of-europe-charter-on-education-for-democratic-citizenship-and-human-rights-education
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/

## CIT-05 — Community Institutions and Responsible Participation
1. UNICEF — Convention on the Rights of the Child, Article 12 (accessed 2026-07-20): https://www.unicef.org/child-rights-convention/convention-text — supports children expressing views in matters affecting them and those views receiving due weight according to age and maturity.
2. UNICEF Innocenti — Why participation matters (accessed 2026-07-20): https://www.unicef.org/innocenti/reports/why-participation-matters — supports meaningful, supported participation rather than token consultation.
3. UNESCO — Global Citizenship Education: Topics and Learning Objectives (accessed 2026-07-20): https://www.unesco.org/en/articles/global-citizenship-education-topics-and-learning-objectives — supports cognitive, socio-emotional and behavioural learning for responsible participation.
4. UNESCO Bangkok/APCEIU — Global citizenship education: a handbook for parents, community and learners in Asia-Pacific (published 2023; updated 2025-06-10; accessed 2026-07-20): https://www.unesco.org/en/articles/global-citizenship-education-handbook-parents-community-and-learners-asia-pacific — supports community participation and adaptable action planning.
5. UNESCO — Global citizenship education: what you need to know (accessed 2026-07-20): https://www.unesco.org/en/global-citizenship-peace-education/need-know — supports active contribution to local and global communities for the collective good.
6. W3C — WCAG 2.2 (accessed 2026-07-20): https://www.w3.org/TR/WCAG22/ — supports keyboard operation, explicit labels, focus and status feedback.

## CIT-06 — Public Rules, Fairness and Reviewing Decisions
1. Council of Europe — Reference Framework of Competences for Democratic Culture (accessed 2026-07-21): https://www.coe.int/en/web/reference-framework-of-competences-for-democratic-culture/ — supports active citizenship, human rights, democracy, rule of law and a systematic education approach.
2. Council of Europe — Model of Competences (accessed 2026-07-21): https://www.coe.int/en/web/reference-framework-of-competences-for-democratic-culture/model — supports values, attitudes, skills, knowledge and critical understanding for democratic decisions.
3. Council of Europe — Guidance for implementation (accessed 2026-07-21): https://www.coe.int/en/web/reference-framework-of-competences-for-democratic-culture/guidance-for-implementation — supports curriculum, pedagogy, assessment, governance and participation applications.
4. UNESCO — Global Citizenship Education: Topics and Learning Objectives (accessed 2026-07-21): https://www.unesco.org/en/articles/global-citizenship-education-topics-and-learning-objectives — supports age-specific cognitive, socio-emotional and behavioural learning objectives.
5. UNESCO Institute for Lifelong Learning — Citizenship education (accessed 2026-07-21): https://www.uil.unesco.org/en/adult-education/global-citizenship-education — supports active roles in building more just, peaceful, tolerant, inclusive and sustainable communities.
6. W3C — WCAG 2.2 (accessed 2026-07-21): https://www.w3.org/TR/WCAG22/ — supports keyboard operation, target size, focus and non-drag alternatives.

## HB-12 — Human Body and Health Capstone
1. WHO — Making every school a health-promoting school: implementation guidance for school health services (published 2026-04-17; accessed 2026-07-21): https://www.who.int/publications/i/item/9789240115736 — supports whole-school, equitable, safe and coordinated health services.
2. WHO — Improving the health and wellbeing of children and adolescents: guidance on scheduled child and adolescent well-care visits (published 2024; accessed 2026-07-21): https://www.who.int/publications/i/item/9789240085336 — supports integrated attention to nutrition, safety, learning, connectedness, autonomy and family/community support.
3. WHO — Physical activity fact sheet (accessed 2026-07-21): https://www.who.int/news-room/fact-sheets/detail/physical-activity — supports age-appropriate movement as one part of health and well-being.
4. WHO — Self-care for health and well-being (updated 2026-06-03; accessed 2026-07-21): https://www.who.int/news-room/fact-sheets/detail/self-care-health-interventions — supports balanced routines, healthy diet, physical activity, sleep and supportive relationships while retaining professional care when needed.
5. UNESCO — Education for health and well-being (accessed 2026-07-21): https://www.unesco.org/en/health-education — supports age-appropriate, rights-based health learning, dignity and respectful help-seeking.
6. UNICEF — Convention on the Rights of the Child and personal-data protection (accessed 2026-07-21): https://www.unicef.org/child-rights-convention/convention-text and https://www.unicef.org/legal/data-protection — supports privacy, dignity, safeguarding and minimum necessary information.
7. W3C — WCAG 2.2 (accessed 2026-07-21): https://www.w3.org/TR/WCAG22/ — supports keyboard operation, semantic controls, visible focus and non-drag alternatives.

## Source-use rules
- Health, water, civic and engineering statements are educational and do not diagnose, certify local safety, provide legal advice or replace professional judgment.
- Child-facing privacy content is general safety education, not jurisdiction-specific legal advice.
- AI activities use fictional examples and must not classify, rank or predict children, sensitive traits, health, disability, ethnicity, religion, gender, behaviour, worth or access to opportunities.
- AI confidence scores are estimates, not guarantees; high-impact decisions require accountable human review, limitation disclosure and a challenge/review route.
- No child-specific identity data, passwords, addresses, precise location, images, health records, symptoms or private communications are transmitted or stored remotely.
- Fictional scenarios and simulated measurements are labelled clearly.
- Environmental simulations do not certify current air, water, soil, slope, landslide, waste-system or electrical safety; real sites and equipment require adult and qualified local assessment.
- Household-energy activities use fictional or aggregate data and do not collect addresses, utility account numbers, income, household schedules or bill images; children do not inspect, open, repair or handle electrical hazards.
- Waste activities use clean fictional cards or prepared clean materials only; children do not search, open, photograph, weigh or touch real waste, sharps, broken glass, leaking batteries, chemicals, medicines, hygiene waste, animal remains or unknown materials.
- Breathing and circulation lessons do not use breath-holding, hyperventilation, timed breathing races, improvised lung testing, pulse challenges, diagnostic interpretation or exertion tests.
- Digestion and food-information activities do not collect diet, weight, body, symptom, allergy or treatment data and do not prescribe calories, restriction, food-group elimination, diagnosis or body comparison.
- Human-body capstone activities use fictional scenarios and aggregate educational evidence only; they prohibit diagnosis, personal health records, body comparison, restrictive eating, excessive exercise, learner profiling and forced disclosure.
- Children do not handle heavy loads, powered machinery, sharp components or unknown materials; adult supervision is required where applicable.
- Maker structure activities use paper, tape and lightweight test objects only; they do not certify real structures and prohibit climbing, overhead tests, people/animals on models and child use of cutting, drilling or hot-glue tools.
- Maker material activities use fictional data cards or clean lightweight adult-prepared samples only; they do not certify real products and prohibit flames, chemicals, solvents, batteries, sharp/powered tools, heavy loads and destructive testing.
- Civic activities do not ask children to expose real conflicts, vote on classmates, disclose family information, report political preferences, investigate real people or redistribute unverified claims.
- Conflict-resolution activities use fictional scenarios, prohibit forced apology/reconciliation and require trusted-adult escalation for threats, bullying, harm, blocking or unsafe situations.
- Public-service participation activities use fictional scenarios only; they do not collect real complaints, political preferences, names, addresses, phone numbers, personal images or family information, and children do not contact strangers or public agencies alone.
- Public-rule and review activities use fictional cases only; they do not collect real disputes, scores, health, disability, family information or political opinions, and children use accountable adult-supported review routes for real concerns.
- Future updates must record access date, source owner, claim supported and any changed recommendation.
