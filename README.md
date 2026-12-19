# ARSHAVIN HOME SCHOOL — แผนการเรียนรู้ ป.4

## Android และด่านปลดล็อกการใช้เครื่อง — 20 ธันวาคม 2569

โครงการสำหรับพัฒนาต่ออยู่ที่ `C:\KHOSAN\ARSHAVIN_HOME_SCHOOL` รวม native Android, เกมทั้งสอง, บทเรียนเดิม 52 บท, โปรไฟล์ในเครื่อง, ประวัติคำตอบ และ Parental Admin

- **ทดลองเว็บ:** เปิด `START_ARSHAVIN.cmd` แล้วเข้า http://127.0.0.1:8080/family/index.html
- **สร้าง/ตรวจ Android:** เปิด `BUILD_ANDROID.cmd` หรือ `npm run android:verify` แล้ว `npm run android:check-apk`
- **ไฟล์ติดตั้งทดสอบ:** `android/app/build/outputs/apk/debug/app-debug.apk` — debug APK, Android 8.0 ขึ้นไป
- **คู่มือเริ่มใช้และรับช่วง:** [ANDROID_APP_HANDOFF_TH.md](docs/ANDROID_APP_HANDOFF_TH.md)
- [ระบบโปรไฟล์และผู้ปกครอง](docs/FAMILY_PROFILES_TH.md) · [Android และข้อจำกัดการล็อก](android/README.md) · [Mobile UI และเสียง](docs/WORDCRAFT_MOBILE_UX_TH.md)

รุ่นพัฒนา **0.2.0** เพิ่มโหมด **Device Owner** สำหรับเครื่องเด็กโดยเฉพาะ: บริการ Android นับเวลาหน้าจอที่ใช้งานได้แม้หน้า ARSHAVIN ปิดอยู่ เมื่อครบกำหนดเปิดด่านเกมและคืนสิทธิ์ใช้เครื่องหลัง native ตรวจว่าทำครบถูกต้อง ตอบผิดเพิ่ม 1 → 2 → 4 ภายในเพดาน มีคำใบ้ เสียงอ่าน MP3 ออฟไลน์ และทางออกด้วย PIN ผู้ปกครอง

**การติดตั้ง APK ธรรมดายังไม่เปิดความสามารถนี้** ต้องเตรียมเครื่องเป็น Device Owner และผู้ปกครองเปิดนโยบายเอง โหมดปกติยังนับเฉพาะการเล่นใน ARSHAVIN เกมไม่แทนรหัสความปลอดภัยของ Android ประวัติ PWA ไม่ย้ายเข้า APK อัตโนมัติ

- [คู่มือโหมดด่านทั้งเครื่องและการตรวจรับ](docs/DEVICE_LEARNING_GATE_ANDROID_TH.md) · [หน้าด่านเกมและเสียงอ่าน](docs/DEVICE_GATE_GAME_UI_TH.md)
- เครื่องเป้าหมาย: **Samsung Galaxy Tab A9+ สำหรับเด็กโดยเฉพาะ** ผู้ปกครองคาดว่า Android 16 / One UI 8.0; ต้องยืนยันรุ่นจากเครื่องก่อนตั้งค่าจริง
- ยังไม่ติดตั้ง จัดสิทธิ์ Device Owner รีเซ็ต หรือทดสอบการบังคับบนแท็บเล็ตจริง ผล build/browser mock ไม่ใช่หลักฐานการล็อกเครื่องจริง

แก้ไฟล์เกมที่ใช้ใน offline whitelist แล้วรัน `npm run offline:build` และ `npm run offline:check` ก่อนสร้าง APK หรือเปิด PR ข้อมูลส่วนตัว/SDK/cache/APK ไม่ถูกนำเข้า Git

ชุดแผนการเรียนรู้แบบบูรณาการภาษาไทย–อังกฤษ สำหรับบ้านเรียน ชั้นประถมศึกษาปีที่ 4

## รายวิชา
1. ร่างกายมนุษย์และการทำงาน — 12 บท / 36 ชั่วโมง
2. วิทยาศาสตร์ปัญญาประดิษฐ์ — 10 บท / 30 ชั่วโมง
3. วิทยาศาสตร์สิ่งแวดล้อม — 10 บท / 30 ชั่วโมง
4. เครื่องมือช่างและการประดิษฐ์ — 10 บท / 30 ชั่วโมง
5. พลเมืองไทย — 10 บท / 30 ชั่วโมง

ทุกเล่มประกอบด้วยคำอธิบายรายวิชา ผลลัพธ์การเรียนรู้ โครงสร้างคะแนน แผนรายบท ใบงานประจำบท เกณฑ์ประเมิน และแบบประมวลผลรายวิชา

## ชุดวิเคราะห์และเนื้อหาเสริมฉบับทันโลก

เพิ่มเมื่อ 19 กรกฎาคม 2569 โดยคงหลักสูตรเดิมไว้และเพิ่มกิจกรรมเฉพาะบท ชิ้นงาน สมรรถนะอนาคต ภาษาอังกฤษเพื่อใช้งานจริง และการประเมินจากหลักฐาน

- [วิเคราะห์ช่องว่างและแผนขยายหลักสูตร](curriculum/grade-4/00_ANALYSIS_AND_EXPANSION_PLAN.md)
- [ร่างกายมนุษย์และการทำงาน: เนื้อหาเสริม](curriculum/grade-4/01_HUMAN_BODY_MODERN_ENRICHMENT.md)
- [วิทยาศาสตร์ปัญญาประดิษฐ์: AI อย่างรับผิดชอบ](curriculum/grade-4/02_AI_SCIENCE_MODERN_ENRICHMENT.md)
- [วิทยาศาสตร์สิ่งแวดล้อม: ภูมิอากาศและชุมชนยืดหยุ่น](curriculum/grade-4/03_ENVIRONMENT_MODERN_ENRICHMENT.md)
- [เครื่องมือช่างและการประดิษฐ์: Maker และ Engineering](curriculum/grade-4/04_MAKER_ENGINEERING_MODERN_ENRICHMENT.md)
- [พลเมืองไทยและพลเมืองดิจิทัล](curriculum/grade-4/05_THAI_AND_DIGITAL_CITIZENSHIP_ENRICHMENT.md)

หัวข้อร่วมสมัยที่เพิ่ม ได้แก่ AI literacy, data privacy, online safety, media verification, PM2.5, climate adaptation, sustainability, engineering design, health data, peaceful conflict resolution และ service learning

## โครงสร้างเอกสาร

- เอกสาร Word ต้นฉบับ: `docs/grade-4/` เมื่ออัปโหลดเรียบร้อย
- เนื้อหาเสริมที่อ่านและแก้ไขบน GitHub: `curriculum/grade-4/`

## สถานะ

- ระดับชั้น: ประถมศึกษาปีที่ 4
- รูปแบบ: บ้านเรียนแบบบูรณาการภาษาไทย–อังกฤษ
- จำนวนรายวิชา: 5 รายวิชา
- จำนวนบทเรียนรวม: 52 บท
- เวลาเรียนรวม: 156 ชั่วโมง
- Modern enrichment: เพิ่มครบ 5 รายวิชาแล้ว

## กรอบแนวคิดที่ใช้

- UNESCO AI Competency Framework for Students
- OECD Learning Compass 2030
- UNESCO Education for Sustainable Development
- UNICEF child online safety and data protection

เนื้อหาทั้งหมดต้องปรับตามบริบทผู้เรียน ใช้เครื่องมือที่เหมาะกับวัย และมีผู้ใหญ่กำกับในกิจกรรมที่เกี่ยวข้องกับเครื่องมือ วงจรไฟฟ้า การทดลอง หรือการใช้อินเทอร์เน็ต

## การใช้งานเว็บไซต์และใบงาน

- หน้าเรียนแต่ละบทเปิดเข้าสู่เนื้อหาโดยตรง ไม่แสดงรายการ 52 บทอยู่ด้านบนอีกต่อไป
- ใช้ปุ่ม **หน้าหลัก / Home** เพื่อกลับไปเลือกบทจาก Pixel Adventure School
- ในแต่ละบทมีลิงก์ **Large-print worksheet (PDF)** และ **Teacher Guide**
- หน้าแรกมีปุ่มดาวน์โหลดใบงานรวมทั้งวิชา 5 กลุ่มวิชา
- PDF เป็น A4 แบบตัวใหญ่ประมาณ 22pt พร้อมพื้นที่เขียนขนาดเหมาะกับลายมือเด็ก ป.5 และไม่มี browser date/time/URL header/footer ในตัวไฟล์
- HTML worksheet เป็น fallback สำหรับการเข้าถึง; PDF คือไฟล์แนะนำสำหรับพิมพ์จริง


## ตรวจสอบและสร้าง PDF

ไฟล์ `worksheets/student/*-a4.html` เป็นหน้าต้นฉบับที่จัดวางไว้ชัดเจน: `.print-page` หนึ่งส่วนเท่ากับกระดาษ A4 หนึ่งหน้า ห้ามลดตัวอักษรหรือพึ่งการตัดหน้าอัตโนมัติเพื่อรักษาจำนวนหน้าเก่า

```sh
npm ci
npx playwright install chromium
npm run print:full
node tests/all-explicit-a4-pages.mjs
node tests/a4-instructional-content-preservation.mjs
```

ต้องติดตั้ง Poppler (`pdftoppm`) สำหรับภาพตรวจ PDF ด้วย ระบบสร้าง PDF รายบท 52 ไฟล์และรวมรายวิชา 5 ไฟล์ ตรวจขอบเขตหน้า จำนวนหน้า เนื้อหาคำแนะนำ และภาพครบทุกหน้าใน `qa/` การตรวจ PR จะอ่าน PDF ที่อยู่ใน commit จริง ส่วน workflow `Rebuild authored A4 worksheet PDFs` เรียกเองเพื่อสร้างไฟล์สำหรับตรวจ ไม่แก้ต้นฉบับหรือส่ง commit กลับอัตโนมัติ
