# ARSHAVIN Android + Family Learning — คู่มือรับช่วง

อัปเดต 20 ธันวาคม 2569 (Asia/Bangkok) ใน `C:\KHOSAN\ARSHAVIN_HOME_SCHOOL` บน branch `feat/android-family-learning` จาก main `d3ca431a` และงานเดิม `064a47fc`

## สิ่งที่ส่งมอบ

APK รุ่นพัฒนา **0.2.0 / versionCode 2** รวมเกม Wordcraft และ WORLD บทเรียน 52 บท ใบงานและคู่มือเดิม โปรไฟล์ ประวัติคำตอบ Parental Admin และโหมดด่านปลดล็อกการใช้เครื่องสำหรับ Device Owner

เครื่องเป้าหมายที่ผู้ปกครองยืนยัน: **Samsung Galaxy Tab A9+ สำหรับเด็กโดยเฉพาะ** ผู้ปกครองคาดว่าใช้ Android 16 / One UI 8.0; ยังไม่ได้อ่านเวอร์ชันจากตัวเครื่อง ยังไม่ติดตั้งหรือ provision เครื่องจริง

## ไฟล์ติดตั้งที่ตรวจแล้ว

- ที่อยู่: `C:\KHOSAN\ARSHAVIN_HOME_SCHOOL\android\app\build\outputs\apk\debug\app-debug.apk`
- ขนาด **70,494,458 bytes** (ประมาณ 70.5 MB); Android 8/API26 ขึ้นไป
- SHA-256: `21607a4a79d166e02589f97cdad67bbc18ecaa9966877c350cb9deb441e2b9e6`
- บรรจุ **3,540 ไฟล์ / 80,478,080 bytes** ของ public runtime; ตรวจชุดไฟล์ ขนาด และ SHA-256 ตรงกับต้นฉบับทั้งหมด
- ลายเซ็นพัฒนา APK Signature Scheme v2 ผ่าน; ยังไม่ใช่ Play Store release
- หลักฐาน: `android/app/build/reports/apk-verification.json`, `QA_REPORT.md`

## เริ่มใช้งานและสร้างต่อ

- เว็บทดลอง: เปิด `START_ARSHAVIN.cmd` แล้วเข้า http://127.0.0.1:8080/family/index.html
- Android: เปิด `BUILD_ANDROID.cmd` หรือ `npm run android:verify` ตามด้วย `npm run android:check-apk`
- เปิดโครงการ `android` ใน Android Studio ได้ เครื่องมือ command-line อยู่เฉพาะโครงการใน `.android-tools`
- แก้ shared runtime แล้วรัน `npm run offline:build` และ `npm run offline:check` ก่อนสร้าง APK
- ตรวจธนาคารคำถาม `npm run device-gate:check`; ตรวจ UI/bridge `npm run test:device-gate`

## เลือกใช้สองโหมดให้ตรงวัตถุประสงค์

| โหมด | การนับเวลาและการปลดด่าน |
| --- | --- |
| ติดตั้ง APK ปกติ / เว็บ | นับเฉพาะหน้า ARSHAVIN ด้านหน้า มีรอบฝึกในแอป การปักหมุด Android ใช้การออกตาม parent/system แยกต่างหาก |
| Device Owner + เปิดโหมดด่านทั้งเครื่อง | DeviceAdminService นับช่วงที่สังเกตว่าจอใช้งานได้และไม่ติด keyguard แม้ UI ARSHAVIN ปิด; ครบเวลาจึงเปิดเกมใน managed lock task; native ตรวจทุกคำตอบและคืนสิทธิ์ใช้เครื่องเมื่อครบ |

การติดตั้ง APK หรือเปิด Device Administrator ปกติไม่ทำให้เป็น Device Owner อัตโนมัติ เกมนี้เป็นด่านกำกับเวลาใช้เครื่อง รหัส PIN/ลายนิ้วมือของ Android ยังคงเป็นระบบความปลอดภัยของเครื่องตามเดิม

รายละเอียดและรายการตรวจรับอยู่ใน [DEVICE_LEARNING_GATE_ANDROID_TH.md](DEVICE_LEARNING_GATE_ANDROID_TH.md) โค้ดไม่ reset/provision เครื่องให้เอง การตั้ง Device Owner ต้องทำเป็นขั้นตอนแยกหลังตรวจข้อมูลและสำรองข้อมูล; หากจำเป็นต้องล้างเครื่องต้องขออนุมัติเครื่องจริงก่อน

## ผู้ปกครองตั้งค่าอย่างไร

1. เปิด Family ตั้ง PIN หน้าเว็บ 6–12 หลัก สร้างชื่อเล่น/สัญลักษณ์ และเลือกโปรไฟล์ ไม่ต้องใช้ชื่อจริง
2. ตั้ง PIN ผู้ปกครอง native Android ผ่านแถบผู้ปกครองด้านบน เก็บแยกจากรหัส Android ที่เด็กอาจรู้
3. บนเครื่อง Device Owner ตรวจสถานะ managed และ service heartbeat แล้วเปิด **ด่านปลดล็อกการใช้เครื่อง** ยืนยันด้วย PIN native
4. ทดลองช่วงเวลา 1 นาที ก่อนใช้ 10 นาทีจริง; ปรับได้ 1–180 นาที เริ่ม 1–5 ข้อ และเพิ่มสูงสุด 0–12 ข้อ ค่าเริ่มต้นปิดโหมด/10 นาที/3 ข้อ/+12 ข้อ
5. ตอบผิดเพิ่ม 1,2,4 แล้วเท่าที่เหลือของเพดาน ข้อที่ทำสำเร็จยังอยู่ ข้อผิดต้องแก้ให้ถูก มีคำใบ้ เสียงอ่านออฟไลน์และตัวช่วยเมื่อผิดซ้ำ
6. ตอบครบแล้วปุ่มกลับไปใช้เครื่องให้ native บันทึกรอบ/เวลาใหม่และออกจาก lock task ผู้ปกครองใช้ PIN ยุติรอบ/ปิดโหมดได้แม้ WebView ขัดข้อง
7. ปิดโหมดก่อนเปลี่ยนผู้เรียนหรือลบโปรไฟล์ที่กำลังใช้ เพื่อรักษาประวัติให้ถูกคน เมนู native ปรับ/ปิดนโยบายได้เมื่อ bridge มีปัญหา

**เมื่อแอปเป็น Device Owner จะไม่ใช้รหัสล็อก Android กู้ PIN ผู้ปกครอง** เพราะเด็กอาจทราบรหัสนั้น รุ่นพัฒนานี้ยังไม่มี recovery code ผู้ปกครองแยกต่างหาก ต้องเก็บ PIN ก่อนเปิดโหมด

## การนับเวลาและขอบเขตผลทดสอบ

นับเฉพาะเวลา interactive/unlocked ที่บริการสังเกตได้ ใช้นาฬิกา monotonic หยุดเมื่อจอดับ มี keyguard กำลังทำด่าน หรือ Android รายงาน call/communication audio mode ไม่อ่านเนื้อหาหรือชื่อวิดีโอจากแอปอื่น การขาดช่วงตรวจวัดถูกนับเป็น monitoring gap โดยไม่เดาว่าเป็นเวลาเล่น

Android จะพยายามผูกบริการของ Device Owner กลับมา แต่กระบวนการ/OEM อาจขัดจังหวะได้ ต้องตรวจจริงบน One UI ว่าด่านขึ้นเหนือ YouTube/เกมอื่นและกัน Home/Overview ได้ตามต้องการ การ build หรือ browser mock ไม่ยืนยันการบังคับบนเครื่องจริง

## ประวัติสำหรับวิเคราะห์

- แบบทดสอบท้ายบทเดิม 52 บทมี 155 ข้อ; Wordcraft/WORLD และด่าน native บันทึกตามการส่งคำตอบจริง ไม่แต่งประวัติย้อนหลังจากคะแนนเก่า
- เก็บโจทย์ คำตอบที่เลือก คำตอบถูก ผลถูก/ผิด ครั้งที่ลอง คำใบ้/ช่วยอ่าน profileId/roundId/sessionId และเวลา; whole-form คือเวลาทั้งแบบฟอร์ม ส่วน native-observed-active-attempt คือเวลาที่สังเกตว่าด่านมี focus และจอใช้งานได้ ไม่ตีความเป็นเวลาคิดที่แม่นยำ
- ประวัติในโปรไฟล์เก็บคำตอบสูงสุด 2,000 รายการ เหตุการณ์ 300 และช่วงใช้งาน 100; มีตัวนับรายการถูกตัด สถิติอิงข้อมูลที่ยังเก็บอยู่
- Native เก็บคำตอบรอนำเข้าสูงสุด 2,000 รายการ รับครั้งละ 200 บันทึกลง history อย่างทนต่อ reload ก่อน ACK; ledger กันซ้ำสูงสุด 4,000 IDs
- ไม่ ACK รายการที่เก็บไม่สำเร็จ ถูกตัดจาก history แล้ว หาโปรไฟล์ไม่พบ หรือข้อมูลขัดกัน; แจ้งผู้ปกครองแทนการย้ายไปเด็กคนอื่น
- JSON/CSV ส่งออกโดยผู้ปกครอง ข้อมูลอยู่ในเครื่อง ไม่มี cloud sync; การล้างข้อมูล/ถอนติดตั้งอาจลบประวัติ
- PWA/GitHub Pages กับ APK ใช้คนละ origin จึงไม่รวม save/profile อัตโนมัติ คะแนนและเวลาไม่ใช่ผลวินิจฉัยการเรียนรู้

## โครงสร้างสำหรับพัฒนาต่อ

| ส่วน | ที่อยู่ | หน้าที่ |
| --- | --- | --- |
| โปรไฟล์/รายงาน | `family/index.html`, `family.js`, `store.js` | โปรไฟล์ นโยบาย รายงาน import/export และ dedupe |
| แยก save/บันทึก | `family/learner-storage.js`, `journal.js`, `lesson-quizzes.js` | แยกผู้เรียน ตรึงเจ้าของข้อมูล เก็บคำตอบจริง |
| รอบฝึกในแอป | `family/gate-core.js`, `gate.js`, `gate.css` | foreground timer; พักเมื่อ managed policy ครองการจับเวลา |
| ด่านทั้งเครื่อง | `family/device-gate.html`, `device-gate.js`, `device-gate.css` | เกม คำใบ้ อ่าน MP3 และ bridge ที่ไม่ตัดสินการปลดเอง |
| คลังคำถาม | `family/device-gate-questions.json`, `tools/build-device-gate-bank.mjs` | exact projection 104 ข้อ/52 บท |
| Native policy | `android/app/src/main/java/com/arshavin/homeschool/DeviceLearning*.java` | budget บริการ นโยบาย การตรวจคำตอบและ journal |
| Native gate | `android/app/src/main/java/com/arshavin/homeschool/DeviceGateActivity.java` | lock task, bridge เฉพาะหน้า, native parent escape |
| เกมและเสียง | `wordcraft/`, `world/` | gameplay เดิม mobile UI และไฟล์เสียงที่รวมใน APK |
| สร้าง/ตรวจ | `tools/android-*.mjs`, `tests/device-*.mjs`, `tests/family-*.mjs` | assets, build/JVM/lint, signature/hash และ browser mocks |

## หลักฐานตรวจรุ่นนี้

- Android verify: BUILD SUCCESSFUL, JVM **30/30**, lint **0 errors / 1 dependency-availability warning**; APK asset tests **2/2** และลายเซ็น/ไฟล์ตรงต้นฉบับ
- Family store/native receipt **29/29**; managed-family browser 6 flows/4 viewports; existing Family 5 viewports
- Gate UI **34 geometry checks/8 viewports**, ตัวอักษร 200%, keyboard/reduced motion; อ่าน MP3 จริงจบ 4 segments ใน Chromium ขณะไม่มี OS TTS voice
- เสียงครบ 104 คำถาม/624 text references/620 MP3 files; Wordcraft mobile 55 checks
- บทเรียน/ใบงานเดิม static 53/53; offline root244/WORLD20/Wordcraft2708 assets และ hash ตรง
- **ยังไม่ทดสอบกับแท็บเล็ตจริง**: Device Owner setup, YouTube interruption, system buttons, reboot, TalkBack, actual pinch/speaker/emergency behavior

## ขั้นถัดไปที่ทำได้

ตรวจ Galaxy Tab A9+ แบบอ่านข้อมูลอย่างเดียว: model code, Android/One UI, WebView, สถานะบัญชี/Device Owner และการสำรองข้อมูล จากนั้นจัดเตรียมการติดตั้งที่ตรงเครื่องและทดสอบรอบ 1 นาทีตาม [รายการตรวจรับ](DEVICE_LEARNING_GATE_ANDROID_TH.md#แผนตรวจรับ-galaxy-tab-a9) ก่อนใช้งานเด็กจริง ใช้ชื่อหัวข้อในเอกสารหากตัวอ่าน Markdown สร้าง anchor ต่างกัน
