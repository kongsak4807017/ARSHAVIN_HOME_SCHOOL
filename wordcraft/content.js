/* ARSHAVIN WORDCRAFT — original, curated learning and adventure content.
 * Thai tiles are written-form pieces, NOT a claim of phoneme segmentation.
 * Combining vowels and tone marks stay attached to a base consonant.
 * Whole-word speech is authoritative; example sentences are practice prompts.
 */
(function () {
  'use strict';

  const words = [];
  const counters = { th: 0, en: 0 };

  function add(lang, level, rows) {
    rows.forEach(function (row) {
      const word = row[0];
      const tiles = lang === 'th' ? row[1].split('|') : Array.from(word);
      const offset = lang === 'th' ? 1 : 0;
      words.push({
        id: lang + '-' + String(++counters[lang]).padStart(3, '0'),
        lang: lang,
        word: word,
        tiles: tiles,
        meaning: row[1 + offset],
        emoji: row[2 + offset],
        level: level,
        category: row[3 + offset],
        say: word,
        example: row[4 + offset],
        // These optional chunks are for a word's written reading display.
        // Never speak each raw tile as if it were an isolated speech sound.
        syllables: row[5 + offset] ? row[5 + offset].split('|') : [word]
      });
    });
  }

  // THAI — Level 1: familiar short words and visible letter order.
  add('th', 1, [
    ['กา', 'ก|า', 'นกสีดำที่ร้อง กา กา', '🐦‍⬛', 'animals', 'กาบินอยู่บนฟ้า'],
    ['ตา', 'ต|า', 'อวัยวะที่ใช้มองเห็น', '👁️', 'home', 'ฉันมีตาสองข้าง'],
    ['มา', 'ม|า', 'เคลื่อนเข้าหาผู้พูด', '👋', 'actions', 'เพื่อนมาหาฉัน'],
    ['ขา', 'ข|า', 'ส่วนของร่างกายที่ใช้ยืนและเดิน', '🦵', 'home', 'ฉันยืนด้วยขาสองข้าง'],
    ['นา', 'น|า', 'พื้นที่สำหรับปลูกข้าว', '🌾', 'nature', 'ชาวนาปลูกข้าวในนา'],
    ['กบ', 'ก|บ', 'สัตว์ที่กระโดดและร้อง อ๊บ อ๊บ', '🐸', 'animals', 'กบกระโดดลงน้ำ'],
    ['มด', 'ม|ด', 'แมลงตัวเล็กที่ชอบเดินเป็นแถว', '🐜', 'animals', 'มดเดินเป็นแถว'],
    ['นก', 'น|ก', 'สัตว์มีปีกและขนนุ่ม', '🐦', 'animals', 'นกเกาะอยู่บนกิ่งไม้'],
    ['แมว', 'แ|ม|ว', 'สัตว์เลี้ยงที่ร้องเหมียว', '🐈', 'animals', 'แมวนอนบนเสื่อ'],
    ['หมา', 'ห|ม|า', 'สัตว์เลี้ยงที่ร้องโฮ่ง', '🐕', 'animals', 'หมาวิ่งเล่นในสวน'],
    ['ปลา', 'ป|ล|า', 'สัตว์ที่ใช้ครีบว่ายน้ำ', '🐟', 'animals', 'ปลาว่ายอยู่ในน้ำ'],
    ['หมี', 'ห|มี', 'สัตว์ตัวใหญ่มีขนหนา', '🐻', 'animals', 'หมีเดินอยู่ในป่า'],
    ['หมู', 'ห|มู', 'สัตว์เลี้ยงจมูกกลมที่ร้องอู๊ด', '🐖', 'animals', 'หมูกินอาหารในคอก'],
    ['ลิง', 'ลิ|ง', 'สัตว์ที่ปีนต้นไม้เก่ง', '🐒', 'animals', 'ลิงปีนต้นไม้'],
    ['วัว', 'วั|ว', 'สัตว์เลี้ยงตัวใหญ่ที่กินหญ้า', '🐄', 'animals', 'วัวกินหญ้าในทุ่ง'],
    ['ม้า', 'ม้|า', 'สัตว์สี่ขาที่วิ่งเร็ว', '🐎', 'animals', 'ม้าวิ่งผ่านทุ่งหญ้า'],
    ['ไก่', 'ไ|ก่', 'สัตว์ปีกที่ออกไข่ให้เรากิน', '🐓', 'animals', 'ไก่เดินอยู่ในสวน'],
    ['ไข่', 'ไ|ข่', 'สิ่งที่แม่ไก่ออกมาและมีเปลือกหุ้ม', '🥚', 'home', 'ฉันกินไข่ต้ม'],
    ['มือ', 'มื|อ', 'อวัยวะที่ใช้หยิบและจับ', '🖐️', 'home', 'ฉันล้างมือก่อนกินข้าว'],
    ['ข้าว', 'ข้|า|ว', 'อาหารเม็ดเล็กที่กินกับกับข้าว', '🍚', 'home', 'ฉันกินข้าวกับไข่'],
    ['น้ำ', 'น้|ำ', 'ของเหลวใสที่เราใช้ดื่ม', '💧', 'nature', 'ฉันดื่มน้ำจากแก้ว'],
    ['นม', 'น|ม', 'เครื่องดื่มสีขาวจากแม่วัว', '🥛', 'home', 'ฉันดื่มนมหนึ่งแก้ว'],
    ['ชา', 'ช|า', 'เครื่องดื่มที่ชงจากใบพืช', '🍵', 'home', 'พ่อชงชาในถ้วย'],
    ['จาน', 'จ|า|น', 'ภาชนะแบนสำหรับใส่อาหาร', '🍽️', 'home', 'ฉันวางข้าวบนจาน'],
    ['ชาม', 'ช|า|ม', 'ภาชนะปากกว้างสำหรับใส่น้ำแกง', '🥣', 'home', 'แม่ใส่แกงในชาม'],
    ['บ้าน', 'บ้|า|น', 'ที่อยู่อาศัยของครอบครัว', '🏠', 'home', 'ฉันอยู่บ้านกับครอบครัว'],
    ['ดาว', 'ด|า|ว', 'จุดสว่างที่เห็นบนท้องฟ้ายามคืน', '⭐', 'nature', 'ฉันมองดาวบนท้องฟ้า'],
    ['ดิน', 'ดิ|น', 'สิ่งที่อยู่บนพื้นและใช้ปลูกต้นไม้', '🟫', 'nature', 'ฉันปลูกต้นไม้ในดิน'],
    ['หิน', 'หิ|น', 'ก้อนแข็งที่พบได้ตามพื้นดิน', '🪨', 'nature', 'ฉันเห็นหินริมทาง'],
    ['ไฟ', 'ไ|ฟ', 'สิ่งที่ให้แสงและความร้อนเมื่อเผาไหม้', '🔥', 'nature', 'กองไฟให้แสงสว่าง'],
    ['ใบ', 'ใ|บ', 'ส่วนของต้นไม้ที่มักมีสีเขียว', '🍃', 'nature', 'ต้นไม้มีใบสีเขียว'],
    ['ลม', 'ล|ม', 'อากาศที่เคลื่อนที่และพัดสิ่งของได้', '🌬️', 'nature', 'ลมพัดใบไม้ไหว'],
    ['ฝน', 'ฝ|น', 'หยดน้ำที่ตกลงมาจากเมฆ', '🌧️', 'nature', 'ฝนตกลงบนหลังคา'],
    ['กิน', 'กิ|น', 'นำอาหารเข้าปาก', '😋', 'actions', 'ฉันกินกล้วย'],
    ['นอน', 'น|อ|น', 'เอนตัวพักบนเตียง', '🛏️', 'actions', 'ฉันนอนบนเตียง'],
    ['เดิน', 'เ|ดิ|น', 'ก้าวเท้าไปข้างหน้า', '🚶', 'actions', 'ฉันเดินไปหาเพื่อน'],
    ['วิ่ง', 'วิ่|ง', 'ก้าวเท้าอย่างรวดเร็ว', '🏃', 'actions', 'ฉันวิ่งเล่นในสนาม'],
    ['ยิ้ม', 'ยิ้|ม', 'แสดงความสุขด้วยใบหน้า', '😊', 'actions', 'ฉันยิ้มให้เพื่อน'],
    ['จับ', 'จั|บ', 'ใช้มือแตะและถือไว้', '🤲', 'actions', 'ฉันจับลูกบอลด้วยมือ'],
    ['เกม', 'เ|ก|ม', 'กิจกรรมเล่นตามกติกา', '🎮', 'adventure', 'ฉันเล่นเกมกับเพื่อน']
  ]);

  // THAI — Level 2: common vowels, tones, and two-part everyday words.
  add('th', 2, [
    ['กระต่าย', 'กระ|ต่าย', 'สัตว์หูยาวที่ชอบกระโดด', '🐇', 'animals', 'กระต่ายกินผัก', 'กระ|ต่าย'],
    ['สุนัข', 'สุ|นัข', 'คำสุภาพที่ใช้เรียกหมา', '🐕', 'animals', 'สุนัขเฝ้าบ้าน', 'สุ|นัข'],
    ['เป็ด', 'เ|ป็|ด', 'สัตว์ปีกที่ว่ายน้ำได้และร้อง ก้าบ', '🦆', 'animals', 'เป็ดว่ายน้ำในสระ'],
    ['ช้าง', 'ช้|า|ง', 'สัตว์ตัวใหญ่ที่มีงวงยาว', '🐘', 'animals', 'ช้างใช้งวงหยิบอาหาร'],
    ['เสือ', 'เ|สื|อ', 'สัตว์ป่าที่มีลายพาดบนตัว', '🐅', 'animals', 'เสือเดินอยู่ในป่า'],
    ['เต่า', 'เ|ต่|า', 'สัตว์ที่มีกระดองแข็ง', '🐢', 'animals', 'เต่าเดินช้า ๆ'],
    ['ผีเสื้อ', 'ผี|เสื้อ', 'แมลงที่มีปีกสีสวย', '🦋', 'animals', 'ผีเสื้อบินหาดอกไม้', 'ผี|เสื้อ'],
    ['แมงมุม', 'แมง|มุม', 'สัตว์แปดขาที่สร้างใย', '🕷️', 'animals', 'แมงมุมสร้างใยใต้กิ่งไม้', 'แมง|มุม'],
    ['ต้นไม้', 'ต้น|ไม้', 'พืชที่มีลำต้น กิ่ง และใบ', '🌳', 'nature', 'ฉันรดน้ำต้นไม้', 'ต้น|ไม้'],
    ['ใบไม้', 'ใบ|ไม้', 'ส่วนสีเขียวที่ติดอยู่บนกิ่ง', '🍃', 'nature', 'ใบไม้ปลิวตามลม', 'ใบ|ไม้'],
    ['ดอกไม้', 'ดอก|ไม้', 'ส่วนของพืชที่มีสีสวยและอาจมีกลิ่นหอม', '🌼', 'nature', 'ดอกไม้บานในสวน', 'ดอก|ไม้'],
    ['ทะเล', 'ทะ|เล', 'แหล่งน้ำเค็มขนาดใหญ่', '🌊', 'nature', 'ฉันเห็นเรือในทะเล', 'ทะ|เล'],
    ['ภูเขา', 'ภู|เขา', 'พื้นที่สูงใหญ่ที่มียอด', '⛰️', 'nature', 'มีเมฆลอยอยู่เหนือภูเขา', 'ภู|เขา'],
    ['หิมะ', 'หิ|มะ', 'เกล็ดน้ำแข็งสีขาวที่ตกจากฟ้า', '❄️', 'nature', 'หิมะปกคลุมพื้นดิน', 'หิ|มะ'],
    ['เมฆ', 'เ|ม|ฆ', 'กลุ่มละอองน้ำที่ลอยบนท้องฟ้า', '☁️', 'nature', 'เมฆสีขาวลอยบนฟ้า'],
    ['ทราย', 'ท|ร|า|ย', 'เม็ดเล็ก ๆ ที่พบตามชายหาด', '🏖️', 'nature', 'ฉันสร้างปราสาททราย'],
    ['ถ้ำ', 'ถ้|ำ', 'ช่องว่างขนาดใหญ่ในภูเขาหรือใต้ดิน', '🕳️', 'adventure', 'นักสำรวจเดินเข้าไปในถ้ำ'],
    ['ถัง', 'ถั|ง', 'ภาชนะทรงสูงสำหรับใส่น้ำหรือสิ่งของ', '🪣', 'home', 'ฉันตักน้ำใส่ถัง'],
    ['โต๊ะ', 'โ|ต๊|ะ', 'เครื่องเรือนที่มีพื้นราบสำหรับวางของ', '🪑', 'home', 'ฉันวางหนังสือบนโต๊ะ'],
    ['เก้าอี้', 'เก้า|อี้', 'เครื่องเรือนสำหรับนั่ง', '🪑', 'home', 'ฉันนั่งบนเก้าอี้', 'เก้า|อี้'],
    ['ประตู', 'ประ|ตู', 'ส่วนที่เปิดปิดเพื่อเข้าออกห้อง', '🚪', 'home', 'ฉันเปิดประตูบ้าน', 'ประ|ตู'],
    ['หมวก', 'ห|ม|ว|ก', 'สิ่งที่สวมบนศีรษะ', '🧢', 'home', 'ฉันใส่หมวกกันแดด'],
    ['เสื้อ', 'เ|สื้|อ', 'เครื่องแต่งกายที่สวมบนลำตัว', '👕', 'home', 'ฉันสวมเสื้อสีฟ้า'],
    ['รองเท้า', 'รอง|เท้า', 'สิ่งที่สวมเพื่อป้องกันเท้า', '👟', 'home', 'ฉันใส่รองเท้าก่อนออกจากบ้าน', 'รอง|เท้า'],
    ['กระเป๋า', 'กระ|เป๋า', 'สิ่งที่ใช้ใส่และพกของ', '🎒', 'home', 'ฉันเก็บดินสอในกระเป๋า', 'กระ|เป๋า'],
    ['หนังสือ', 'หนัง|สือ', 'สิ่งที่มีหน้ากระดาษและเรื่องให้อ่าน', '📖', 'home', 'ฉันอ่านหนังสือกับพ่อ', 'หนัง|สือ'],
    ['ดินสอ', 'ดิน|สอ', 'อุปกรณ์เขียนที่ลบได้', '✏️', 'home', 'ฉันใช้ดินสอเขียนชื่อ', 'ดิน|สอ'],
    ['กล่อง', 'ก|ล่|อ|ง', 'ภาชนะสำหรับเก็บของที่มีรูปทรงเหลี่ยม', '📦', 'home', 'ฉันเก็บของเล่นในกล่อง'],
    ['ลูกบอล', 'ลูก|บอล', 'ของเล่นทรงกลมที่กลิ้งและเด้งได้', '⚽', 'home', 'ฉันเตะลูกบอลในสนาม', 'ลูก|บอล'],
    ['แก้ว', 'แ|ก้|ว', 'ภาชนะสำหรับใส่เครื่องดื่ม', '🥛', 'home', 'ฉันเทน้ำใส่แก้ว'],
    ['แตงโม', 'แตง|โม', 'ผลไม้ลูกใหญ่ เนื้อฉ่ำน้ำ มักมีสีแดง', '🍉', 'home', 'ฉันกินแตงโมหลังอาหาร', 'แตง|โม'],
    ['กล้วย', 'ก|ล้|ว|ย', 'ผลไม้สีเหลืองที่มีรูปร่างยาวโค้ง', '🍌', 'home', 'ฉันปอกกล้วยก่อนกิน'],
    ['ส้ม', 'ส้|ม', 'ผลไม้กลมที่แบ่งเนื้อออกเป็นกลีบ', '🍊', 'home', 'แม่แบ่งส้มให้ฉัน'],
    ['มะม่วง', 'มะ|ม่วง', 'ผลไม้ที่สุกแล้วมักมีสีเหลือง', '🥭', 'home', 'มะม่วงสุกมีรสหวาน', 'มะ|ม่วง'],
    ['มะนาว', 'มะ|นาว', 'ผลไม้กลมสีเขียวที่มีรสเปรี้ยว', '🍋‍🟩', 'home', 'แม่บีบมะนาวลงในน้ำ', 'มะ|นาว'],
    ['อ่าน', 'อ่|า|น', 'ดูตัวหนังสือและทำความเข้าใจ', '📖', 'actions', 'ฉันอ่านนิทานทีละหน้า'],
    ['เขียน', 'เ|ขี|ย|น', 'ทำตัวหนังสือลงบนกระดาษ', '✍️', 'actions', 'ฉันเขียนชื่อของฉัน'],
    ['เล่น', 'เ|ล่|น', 'ทำกิจกรรมเพื่อความสนุก', '🧩', 'actions', 'ฉันเล่นตัวต่อกับเพื่อน'],
    ['ฟัง', 'ฟั|ง', 'ตั้งใจรับเสียงด้วยหู', '👂', 'actions', 'ฉันฟังเสียงนกร้อง'],
    ['ช่วย', 'ช่|ว|ย', 'ทำให้คนอื่นทำสิ่งหนึ่งได้ง่ายขึ้น', '🤝', 'actions', 'ฉันช่วยแม่เก็บของ']
  ]);

  // THAI — Level 3: longer written words, compounds, and adventure words.
  add('th', 3, [
    ['ค้างคาว', 'ค้าง|คาว', 'สัตว์เลี้ยงลูกด้วยนมที่บินได้', '🦇', 'animals', 'ค้างคาวบินออกหากินตอนค่ำ', 'ค้าง|คาว'],
    ['จิ้งจอก', 'จิ้ง|จอก', 'สัตว์ป่าหน้าคล้ายหมาที่มีหางเป็นพวง', '🦊', 'animals', 'จิ้งจอกเดินผ่านพุ่มไม้', 'จิ้ง|จอก'],
    ['จิงโจ้', 'จิง|โจ้', 'สัตว์ที่กระโดดด้วยขาหลังและมีถุงหน้าท้อง', '🦘', 'animals', 'จิงโจ้กระโดดไปข้างหน้า', 'จิง|โจ้'],
    ['เพนกวิน', 'เพน|กวิน', 'นกที่บินไม่ได้แต่ว่ายน้ำเก่ง', '🐧', 'animals', 'เพนกวินว่ายน้ำหาอาหาร', 'เพน|กวิน'],
    ['มังกร', 'มัง|กร', 'สัตว์ในนิทานที่มีลำตัวคล้ายงูใหญ่', '🐉', 'adventure', 'มังกรในนิทานเฝ้าปราสาท', 'มัง|กร'],
    ['เต่าทอง', 'เต่า|ทอง', 'แมลงปีกแข็งตัวเล็กที่มีจุดบนปีก', '🐞', 'animals', 'เต่าทองเกาะอยู่บนใบไม้', 'เต่า|ทอง'],
    ['ตั๊กแตน', 'ตั๊ก|แตน', 'แมลงที่มีขาหลังยาวและกระโดดเก่ง', '🦗', 'animals', 'ตั๊กแตนกระโดดในทุ่งหญ้า', 'ตั๊ก|แตน'],
    ['กระรอก', 'กระ|รอก', 'สัตว์ตัวเล็กหางฟูที่ปีนต้นไม้เก่ง', '🐿️', 'animals', 'กระรอกกระโดดข้ามกิ่งไม้', 'กระ|รอก'],
    ['รุ้งกินน้ำ', 'รุ้ง|กิน|น้ำ', 'แถบสีโค้งบนท้องฟ้าที่เกิดจากแสงผ่านหยดน้ำ', '🌈', 'nature', 'ฉันเห็นรุ้งกินน้ำหลังฝนตก', 'รุ้ง|กิน|น้ำ'],
    ['ทานตะวัน', 'ทาน|ตะ|วัน', 'ดอกไม้สีเหลืองดอกใหญ่ที่มีเมล็ดตรงกลาง', '🌻', 'nature', 'ดอกทานตะวันบานในสวน', 'ทาน|ตะ|วัน'],
    ['น้ำตก', 'น้ำ|ตก', 'น้ำที่ไหลจากที่สูงลงสู่ที่ต่ำ', '🏞️', 'nature', 'น้ำตกไหลลงสู่แอ่งน้ำ', 'น้ำ|ตก'],
    ['แม่น้ำ', 'แม่|น้ำ', 'ทางน้ำขนาดใหญ่ที่ไหลผ่านแผ่นดิน', '🏞️', 'nature', 'เรือแล่นไปตามแม่น้ำ', 'แม่|น้ำ'],
    ['ก้อนเมฆ', 'ก้อน|เมฆ', 'กลุ่มเมฆที่มองเห็นเป็นรูปร่าง', '☁️', 'nature', 'ก้อนเมฆดูคล้ายกระต่าย', 'ก้อน|เมฆ'],
    ['ใบหญ้า', 'ใบ|หญ้า', 'ส่วนใบเรียวยาวของต้นหญ้า', '🌿', 'nature', 'น้ำค้างเกาะบนใบหญ้า', 'ใบ|หญ้า'],
    ['แสงแดด', 'แสง|แดด', 'แสงที่ส่องมาจากดวงอาทิตย์', '☀️', 'nature', 'แสงแดดส่องผ่านหน้าต่าง', 'แสง|แดด'],
    ['เปลวไฟ', 'เปลว|ไฟ', 'ส่วนสว่างที่ลุกไหวอยู่เหนือเชื้อเพลิง', '🔥', 'nature', 'เปลวไฟไหวอยู่บนเทียน', 'เปลว|ไฟ'],
    ['ก้อนหิน', 'ก้อน|หิน', 'หินหนึ่งชิ้นที่มีรูปร่างเป็นก้อน', '🪨', 'nature', 'ก้อนหินวางอยู่ริมลำธาร', 'ก้อน|หิน'],
    ['ปะการัง', 'ปะ|กา|รัง', 'สัตว์ทะเลที่รวมกันเป็นแนวหลากสี', '🪸', 'nature', 'ปลาว่ายอยู่ข้างปะการัง', 'ปะ|กา|รัง'],
    ['เตียงนอน', 'เตียง|นอน', 'เครื่องเรือนสำหรับเอนตัวนอน', '🛏️', 'home', 'ฉันจัดผ้าห่มบนเตียงนอน', 'เตียง|นอน'],
    ['หน้าต่าง', 'หน้า|ต่าง', 'ช่องบนผนังที่เปิดรับแสงและลม', '🪟', 'home', 'ฉันเปิดหน้าต่างรับลม', 'หน้า|ต่าง'],
    ['ตะเกียง', 'ตะ|เกียง', 'เครื่องให้แสงสว่างที่มีที่บังลม', '🏮', 'home', 'ตะเกียงส่องแสงในกระท่อม', 'ตะ|เกียง'],
    ['นาฬิกา', 'นา|ฬิ|กา', 'เครื่องมือที่ใช้บอกเวลา', '⏰', 'home', 'ฉันดูเวลาจากนาฬิกา', 'นา|ฬิ|กา'],
    ['กระดาษ', 'กระ|ดาษ', 'แผ่นบางที่ใช้เขียนหรือวาดรูป', '📄', 'home', 'ฉันวาดดาวบนกระดาษ', 'กระ|ดาษ'],
    ['กรรไกร', 'กรร|ไกร', 'อุปกรณ์สองคมสำหรับตัด', '✂️', 'home', 'ฉันใช้กรรไกรตัดกระดาษ', 'กรร|ไกร'],
    ['กระดุม', 'กระ|ดุม', 'ชิ้นเล็กที่ใช้กลัดเสื้อ', '🔘', 'home', 'ฉันติดกระดุมเสื้อ', 'กระ|ดุม'],
    ['กระทะ', 'กระ|ทะ', 'ภาชนะก้นตื้นสำหรับทอดหรือผัด', '🍳', 'home', 'แม่ทอดไข่ในกระทะ', 'กระ|ทะ'],
    ['ตะกร้า', 'ตะ|กร้า', 'ภาชนะมีช่องสำหรับใส่และหิ้วของ', '🧺', 'home', 'ฉันใส่ผักลงในตะกร้า', 'ตะ|กร้า'],
    ['ข้าวโพด', 'ข้าว|โพด', 'พืชที่มีเมล็ดเรียงอยู่บนฝัก', '🌽', 'home', 'ฉันกินข้าวโพดต้ม', 'ข้าว|โพด'],
    ['ออกเดินทาง', 'ออก|เดิน|ทาง', 'เริ่มไปยังสถานที่ที่ตั้งใจไว้', '🎒', 'adventure', 'พวกเราออกเดินทางตอนเช้า', 'ออก|เดิน|ทาง'],
    ['สมบัติ', 'สม|บัติ', 'สิ่งของมีค่าที่เก็บรักษาไว้', '💰', 'adventure', 'นักสำรวจพบสมบัติในหีบ', 'สม|บัติ'],
    ['ดาบวิเศษ', 'ดาบ|วิ|เศษ', 'ดาบที่มีพลังพิเศษในนิทาน', '⚔️', 'adventure', 'ผู้กล้าถือดาบวิเศษ', 'ดาบ|วิ|เศษ'],
    ['เพชร', 'เ|พ|ช|ร', 'อัญมณีแข็งที่เจียระไนให้เป็นประกาย', '💎', 'adventure', 'เพชรส่องประกายในหีบ'],
    ['โล่ทอง', 'โล่|ทอง', 'อุปกรณ์ป้องกันสีทองของผู้กล้า', '🛡️', 'adventure', 'ผู้กล้าถือโล่ทอง', 'โล่|ทอง'],
    ['กุญแจ', 'กุญ|แจ', 'เครื่องมือที่ใช้ไขล็อก', '🗝️', 'adventure', 'ฉันใช้กุญแจเปิดหีบ', 'กุญ|แจ'],
    ['แผนที่', 'แผน|ที่', 'ภาพที่แสดงตำแหน่งของสถานที่', '🗺️', 'adventure', 'ฉันดูทางจากแผนที่', 'แผน|ที่'],
    ['เก็บของ', 'เก็บ|ของ', 'นำสิ่งของไปไว้ในที่ของมัน', '📦', 'actions', 'ฉันเก็บของหลังเล่นเสร็จ', 'เก็บ|ของ'],
    ['ต่อสู้', 'ต่อ|สู้', 'เผชิญหน้ากับคู่ต่อสู้', '⚔️', 'adventure', 'ผู้กล้าต่อสู้กับมังกรในเกม', 'ต่อ|สู้'],
    ['ก่อสร้าง', 'ก่อ|สร้าง', 'ทำอาคารหรือสิ่งของให้เป็นรูปร่าง', '🧱', 'actions', 'ช่างก่อสร้างบ้านให้แข็งแรง', 'ก่อ|สร้าง'],
    ['ปลูกผัก', 'ปลูก|ผัก', 'นำเมล็ดหรือกล้าลงดินให้เติบโต', '🥬', 'actions', 'ฉันปลูกผักในสวน', 'ปลูก|ผัก'],
    ['แบ่งปัน', 'แบ่ง|ปัน', 'ให้ผู้อื่นได้ใช้หรือรับบางส่วนด้วย', '🤝', 'actions', 'ฉันแบ่งปันของเล่นกับเพื่อน', 'แบ่ง|ปัน']
  ]);

  // ENGLISH — Level 1: short high-frequency and familiar concrete words.
  add('en', 1, [
    ['cat', 'แมว', '🐈', 'animals', 'I see a cat.'],
    ['dog', 'สุนัข', '🐕', 'animals', 'The dog can run.'],
    ['pig', 'หมู', '🐖', 'animals', 'The pig is pink.'],
    ['hen', 'แม่ไก่', '🐔', 'animals', 'The hen has an egg.'],
    ['fox', 'จิ้งจอก', '🦊', 'animals', 'The fox has a long tail.'],
    ['bat', 'ค้างคาว', '🦇', 'animals', 'The bat can fly.'],
    ['rat', 'หนู', '🐀', 'animals', 'The rat is small.'],
    ['ant', 'มด', '🐜', 'animals', 'The ant is on a leaf.'],
    ['bug', 'แมลงตัวเล็ก', '🐛', 'animals', 'A bug is on a log.'],
    ['bee', 'ผึ้ง', '🐝', 'animals', 'A bee is on a flower.'],
    ['cow', 'วัว', '🐄', 'animals', 'The cow eats grass.'],
    ['sun', 'ดวงอาทิตย์', '☀️', 'nature', 'The sun is bright.'],
    ['mud', 'โคลน', '🟫', 'nature', 'My boots are in the mud.'],
    ['log', 'ท่อนไม้', '🪵', 'nature', 'The log is big.'],
    ['egg', 'ไข่', '🥚', 'home', 'I see an egg.'],
    ['cup', 'ถ้วย', '☕', 'home', 'This is my cup.'],
    ['hat', 'หมวก', '🧢', 'home', 'I wear a hat.'],
    ['bag', 'กระเป๋า', '🎒', 'home', 'The bag is red.'],
    ['box', 'กล่อง', '📦', 'home', 'The toy is in the box.'],
    ['bed', 'เตียง', '🛏️', 'home', 'This is my bed.'],
    ['pen', 'ปากกา', '🖊️', 'home', 'I have a pen.'],
    ['map', 'แผนที่', '🗺️', 'adventure', 'I read the map.'],
    ['key', 'กุญแจ', '🗝️', 'adventure', 'This key opens the door.'],
    ['toy', 'ของเล่น', '🧸', 'home', 'I like my toy.'],
    ['bus', 'รถประจำทาง', '🚌', 'home', 'The bus is big.'],
    ['car', 'รถยนต์', '🚗', 'home', 'The car is red.'],
    ['red', 'สีแดง', '🔴', 'home', 'The ball is red.'],
    ['big', 'ใหญ่', '🐘', 'home', 'The box is big.'],
    ['run', 'วิ่ง', '🏃', 'actions', 'I can run.'],
    ['hop', 'กระโดดขาเดียวหรือกระโดดสั้น ๆ', '🐇', 'actions', 'I can hop.'],
    ['sit', 'นั่ง', '🪑', 'actions', 'I sit on a chair.'],
    ['dig', 'ขุด', '⛏️', 'actions', 'I dig in the sand.'],
    ['eat', 'กิน', '😋', 'actions', 'I eat an apple.'],
    ['see', 'มองเห็น', '👁️', 'actions', 'I see a bird.'],
    ['go', 'ไป', '🚶', 'actions', 'We can go now.'],
    ['up', 'ขึ้นหรือข้างบน', '⬆️', 'actions', 'The bird flies up.'],
    ['on', 'อยู่บน', '📦', 'home', 'The cat is on the bed.'],
    ['in', 'อยู่ข้างใน', '🎒', 'home', 'The key is in the bag.'],
    ['ten', 'สิบ', '🔟', 'home', 'I have ten blocks.'],
    ['six', 'หก', '🎲', 'home', 'I see six stars.']
  ]);

  // ENGLISH — Level 2: familiar words with more spelling patterns.
  add('en', 2, [
    ['fish', 'ปลา', '🐟', 'animals', 'The fish swims in the pond.'],
    ['bird', 'นก', '🐦', 'animals', 'A bird is in the tree.'],
    ['frog', 'กบ', '🐸', 'animals', 'The frog can jump.'],
    ['duck', 'เป็ด', '🦆', 'animals', 'The duck swims in the lake.'],
    ['bear', 'หมี', '🐻', 'animals', 'The bear is big.'],
    ['lion', 'สิงโต', '🦁', 'animals', 'The lion has a mane.'],
    ['goat', 'แพะ', '🐐', 'animals', 'The goat eats grass.'],
    ['crab', 'ปู', '🦀', 'animals', 'The crab walks on the sand.'],
    ['deer', 'กวาง', '🦌', 'animals', 'The deer lives in the forest.'],
    ['owl', 'นกฮูก', '🦉', 'animals', 'The owl is in the tree.'],
    ['tree', 'ต้นไม้', '🌳', 'nature', 'The tree has green leaves.'],
    ['leaf', 'ใบไม้หนึ่งใบ', '🍃', 'nature', 'A leaf falls from the tree.'],
    ['rain', 'ฝน', '🌧️', 'nature', 'The rain makes the ground wet.'],
    ['snow', 'หิมะ', '❄️', 'nature', 'The snow is white.'],
    ['wind', 'ลม', '🌬️', 'nature', 'The wind moves the leaves.'],
    ['star', 'ดาว', '⭐', 'nature', 'I see a bright star.'],
    ['moon', 'ดวงจันทร์', '🌙', 'nature', 'The moon is in the sky.'],
    ['fire', 'ไฟ', '🔥', 'nature', 'The fire is warm.'],
    ['rock', 'หิน', '🪨', 'nature', 'A rock is by the river.'],
    ['sand', 'ทราย', '🏖️', 'nature', 'I build with sand.'],
    ['pond', 'สระน้ำ', '🏞️', 'nature', 'The frog is in the pond.'],
    ['lake', 'ทะเลสาบ', '🏞️', 'nature', 'A boat is on the lake.'],
    ['hill', 'เนินเขา', '⛰️', 'nature', 'We walk up the hill.'],
    ['seed', 'เมล็ดพืช', '🌱', 'nature', 'I plant a seed.'],
    ['wood', 'ไม้', '🪵', 'nature', 'The hut is made of wood.'],
    ['book', 'หนังสือ', '📖', 'home', 'I read a book.'],
    ['door', 'ประตู', '🚪', 'home', 'I open the door.'],
    ['hand', 'มือ', '🖐️', 'home', 'I hold a pencil in my hand.'],
    ['foot', 'เท้าหนึ่งข้าง', '🦶', 'home', 'I put a sock on my foot.'],
    ['boat', 'เรือ', '⛵', 'adventure', 'The boat is on the water.'],
    ['milk', 'นม', '🥛', 'home', 'I drink a glass of milk.'],
    ['rice', 'ข้าว', '🍚', 'home', 'I eat rice with an egg.'],
    ['cake', 'ขนมเค้ก', '🍰', 'home', 'We share a cake.'],
    ['corn', 'ข้าวโพด', '🌽', 'home', 'The corn is yellow.'],
    ['apple', 'แอปเปิล', '🍎', 'home', 'I eat a red apple.'],
    ['jump', 'กระโดด', '🦘', 'actions', 'I can jump over the log.'],
    ['walk', 'เดิน', '🚶', 'actions', 'We walk to the garden.'],
    ['draw', 'วาดรูป', '✏️', 'actions', 'I draw a star.'],
    ['sing', 'ร้องเพลง', '🎵', 'actions', 'We sing a song.'],
    ['help', 'ช่วย', '🤝', 'actions', 'I help my friend.']
  ]);

  // ENGLISH — Level 3: adventure, crafting, and longer familiar words.
  add('en', 3, [
    ['rabbit', 'กระต่าย', '🐇', 'animals', 'The rabbit has long ears.'],
    ['turtle', 'เต่า', '🐢', 'animals', 'The turtle has a hard shell.'],
    ['dragon', 'มังกร', '🐉', 'adventure', 'The dragon guards the castle.'],
    ['spider', 'แมงมุม', '🕷️', 'animals', 'The spider makes a web.'],
    ['monkey', 'ลิง', '🐒', 'animals', 'The monkey climbs a tree.'],
    ['panda', 'หมีแพนด้า', '🐼', 'animals', 'The panda eats bamboo.'],
    ['tiger', 'เสือ', '🐅', 'animals', 'The tiger has stripes.'],
    ['whale', 'วาฬ', '🐋', 'animals', 'The whale swims in the sea.'],
    ['shark', 'ปลาฉลาม', '🦈', 'animals', 'The shark swims past the fish.'],
    ['beetle', 'ด้วง', '🪲', 'animals', 'A beetle is on the log.'],
    ['flower', 'ดอกไม้', '🌼', 'nature', 'The flower is yellow.'],
    ['forest', 'ป่า', '🌲', 'nature', 'Many trees grow in the forest.'],
    ['river', 'แม่น้ำ', '🏞️', 'nature', 'The river flows to the sea.'],
    ['island', 'เกาะ', '🏝️', 'nature', 'The island has a sandy beach.'],
    ['garden', 'สวน', '🌷', 'nature', 'We grow flowers in the garden.'],
    ['rainbow', 'รุ้งกินน้ำ', '🌈', 'nature', 'I see a rainbow after the rain.'],
    ['cloud', 'เมฆ', '☁️', 'nature', 'The cloud looks like a rabbit.'],
    ['stone', 'ก้อนหิน', '🪨', 'nature', 'I find a smooth stone.'],
    ['crystal', 'ผลึก', '💎', 'adventure', 'The crystal shines in the cave.'],
    ['diamond', 'เพชร', '💎', 'adventure', 'The diamond sparkles in the chest.'],
    ['castle', 'ปราสาท', '🏰', 'adventure', 'The castle has tall walls.'],
    ['bridge', 'สะพาน', '🌉', 'adventure', 'We cross the bridge.'],
    ['shield', 'โล่', '🛡️', 'adventure', 'The hero holds a shield.'],
    ['sword', 'ดาบ', '⚔️', 'adventure', 'The hero carries a sword.'],
    ['helmet', 'หมวกนิรภัย', '🪖', 'adventure', 'I wear a helmet on my bike.'],
    ['chest', 'หีบ', '🧰', 'adventure', 'I open the treasure chest.'],
    ['torch', 'คบไฟ', '🔦', 'adventure', 'The torch lights the cave.'],
    ['ladder', 'บันไดที่ใช้ปีน', '🪜', 'adventure', 'The ladder reaches the tree house.'],
    ['window', 'หน้าต่าง', '🪟', 'home', 'I look out of the window.'],
    ['basket', 'ตะกร้า', '🧺', 'home', 'The basket is full of apples.'],
    ['pencil', 'ดินสอ', '✏️', 'home', 'I draw with a pencil.'],
    ['button', 'กระดุม', '🔘', 'home', 'My shirt has a blue button.'],
    ['rocket', 'จรวด', '🚀', 'adventure', 'The rocket goes into space.'],
    ['orange', 'ส้ม', '🍊', 'home', 'I peel an orange.'],
    ['banana', 'กล้วย', '🍌', 'home', 'The banana is yellow.'],
    ['listen', 'ฟังอย่างตั้งใจ', '👂', 'actions', 'I listen to the birds.'],
    ['build', 'สร้าง', '🧱', 'actions', 'We build a house with blocks.'],
    ['craft', 'ประดิษฐ์หรือคราฟต์', '🛠️', 'actions', 'We craft a toy boat.'],
    ['share', 'แบ่งปัน', '🤝', 'actions', 'I share my toys with a friend.'],
    ['explore', 'สำรวจ', '🧭', 'adventure', 'We explore the island.']
  ]);

  const biomes = [
    { id: 'meadow', name: 'ทุ่งสายลม', subtitle: 'Windy Meadow', emoji: '🌿', color: '#70ce8a', needStars: 0, goal: 'ช่วยนกฮูกเก็บพลังคำในทุ่งสีเขียว' },
    { id: 'crystal', name: 'ป่าคริสตัล', subtitle: 'Crystal Grove', emoji: '💎', color: '#9b8cfa', needStars: 5, goal: 'ตามหาแสงผลึกที่หลงอยู่ในป่า' },
    { id: 'frost', name: 'เกาะหิมะ', subtitle: 'Frost Island', emoji: '❄️', color: '#8bdff5', needStars: 12, goal: 'จุดแสงอุ่นให้เกาะหิมะกลับมามีชีวิต' },
    { id: 'ember', name: 'หุบเขาประกายไฟ', subtitle: 'Ember Valley', emoji: '🔥', color: '#ffac6a', needStars: 20, goal: 'ปลุกพลังดาบวิเศษและพบผู้พิทักษ์หุบเขา' }
  ];

  const monsters = [
    { id: 'meadow-slime', name: 'สไลม์ใบอ่อน', emoji: '🟢', biome: 0, shape: 'slime', color: 0x7ce88f, hp: 1, reward: 30, boss: false },
    { id: 'meadow-bat', name: 'ค้างคาวเมล็ดหญ้า', emoji: '🦇', biome: 0, shape: 'bat', color: 0x9a88d8, hp: 1, reward: 30, boss: false },
    { id: 'meadow-mushroom', name: 'เห็ดหมวกแดง', emoji: '🍄', biome: 0, shape: 'mushroom', color: 0xf77b76, hp: 1, reward: 35, boss: false },
    { id: 'meadow-beetle', name: 'ด้วงมรกต', emoji: '🪲', biome: 0, shape: 'beetle', color: 0x43baa7, hp: 1, reward: 35, boss: false },
    { id: 'meadow-golem', name: 'โกเลมตะไคร่', emoji: '🪨', biome: 0, shape: 'golem', color: 0x8baf80, hp: 2, reward: 55, boss: false },
    { id: 'meadow-dragon', name: 'มังกรดอกหญ้า', emoji: '🐉', biome: 0, shape: 'dragon', color: 0xecc463, hp: 2, reward: 60, boss: false },
    { id: 'crystal-slime', name: 'สไลม์อเมทิสต์', emoji: '🟣', biome: 1, shape: 'slime', color: 0xc391f5, hp: 1, reward: 40, boss: false },
    { id: 'crystal-bat', name: 'ค้างคาวแสงดาว', emoji: '🦇', biome: 1, shape: 'bat', color: 0x68c8ed, hp: 1, reward: 40, boss: false },
    { id: 'crystal-mushroom', name: 'เห็ดโคมม่วง', emoji: '🍄', biome: 1, shape: 'mushroom', color: 0xb47ae8, hp: 1, reward: 45, boss: false },
    { id: 'crystal-beetle', name: 'ด้วงแก้วฟ้า', emoji: '🪲', biome: 1, shape: 'beetle', color: 0x57d5ea, hp: 1, reward: 45, boss: false },
    { id: 'crystal-golem', name: 'โกเลมผลึก', emoji: '💎', biome: 1, shape: 'golem', color: 0x9686ef, hp: 2, reward: 65, boss: false },
    { id: 'crystal-dragon', name: 'มังกรพลอยชมพู', emoji: '🐉', biome: 1, shape: 'dragon', color: 0xf392c9, hp: 2, reward: 70, boss: false },
    { id: 'frost-slime', name: 'สไลม์เกล็ดหิมะ', emoji: '🔵', biome: 2, shape: 'slime', color: 0x9de5fa, hp: 1, reward: 50, boss: false },
    { id: 'frost-bat', name: 'ค้างคาวหมอกขาว', emoji: '🦇', biome: 2, shape: 'bat', color: 0xb4c4e7, hp: 1, reward: 50, boss: false },
    { id: 'frost-mushroom', name: 'เห็ดหมวกน้ำแข็ง', emoji: '🍄', biome: 2, shape: 'mushroom', color: 0x7ebcfa, hp: 1, reward: 55, boss: false },
    { id: 'frost-beetle', name: 'ด้วงเกล็ดฟ้า', emoji: '🪲', biome: 2, shape: 'beetle', color: 0x71d2df, hp: 1, reward: 55, boss: false },
    { id: 'frost-golem', name: 'โกเลมหิมะ', emoji: '⛄', biome: 2, shape: 'golem', color: 0xe3f4ff, hp: 2, reward: 75, boss: false },
    { id: 'frost-dragon', name: 'มังกรลมหิมะ', emoji: '🐉', biome: 2, shape: 'dragon', color: 0x8fa5f5, hp: 2, reward: 80, boss: false },
    { id: 'ember-slime', name: 'สไลม์แสงอุ่น', emoji: '🟠', biome: 3, shape: 'slime', color: 0xffb96e, hp: 1, reward: 60, boss: false },
    { id: 'ember-bat', name: 'ค้างคาวถ่านแดง', emoji: '🦇', biome: 3, shape: 'bat', color: 0xba6d74, hp: 1, reward: 60, boss: false },
    { id: 'ember-mushroom', name: 'เห็ดประกายทอง', emoji: '🍄', biome: 3, shape: 'mushroom', color: 0xffca69, hp: 1, reward: 65, boss: false },
    { id: 'ember-beetle', name: 'ด้วงเกราะทองแดง', emoji: '🪲', biome: 3, shape: 'beetle', color: 0xdb8b55, hp: 1, reward: 65, boss: false },
    { id: 'ember-golem', name: 'โกเลมลาวา', emoji: '🌋', biome: 3, shape: 'golem', color: 0xc67c63, hp: 2, reward: 85, boss: false },
    { id: 'ember-dragon', name: 'มังกรเปลวส้ม', emoji: '🐉', biome: 3, shape: 'dragon', color: 0xff9274, hp: 2, reward: 90, boss: false },
    { id: 'boss-meadow', name: 'เจ้าป่าพฤกษา', emoji: '🌳', biome: 0, shape: 'golem', color: 0x51bb86, hp: 3, reward: 180, boss: true },
    { id: 'boss-crystal', name: 'ราชันมังกรผลึก', emoji: '🔮', biome: 1, shape: 'dragon', color: 0xc18dff, hp: 3, reward: 220, boss: true },
    { id: 'boss-frost', name: 'ยักษ์หิมะดวงดาว', emoji: '❄️', biome: 2, shape: 'golem', color: 0xbbecff, hp: 3, reward: 260, boss: true },
    { id: 'boss-ember', name: 'มังกรอาทิตย์อุ่น', emoji: '☀️', biome: 3, shape: 'dragon', color: 0xffb14f, hp: 3, reward: 300, boss: true }
  ];

  const recipes = [
    { id: 'oak-sword', name: 'ดาบไม้ผู้กล้า', emoji: '🗡️', description: 'พลังโจมตี 1 • คะแนนคำสำเร็จเพิ่ม 2', cost: { wood: 5, stone: 0, crystal: 0 }, words: 1, type: 'weapon', tier: 1, unlockStars: 0 },
    { id: 'stone-sword', name: 'ดาบหินสายลม', emoji: '⚔️', description: 'พลังโจมตี 1 • คะแนนคำสำเร็จเพิ่ม 4', cost: { wood: 6, stone: 7, crystal: 0 }, words: 2, type: 'weapon', tier: 2, unlockStars: 3 },
    { id: 'crystal-sword', name: 'ดาบคริสตัล', emoji: '💎', description: 'พลังโจมตี 2 • คะแนนคำสำเร็จเพิ่ม 6', cost: { wood: 8, stone: 10, crystal: 7 }, words: 2, type: 'weapon', tier: 3, unlockStars: 8 },
    { id: 'sun-sword', name: 'ดาบแสงอาทิตย์', emoji: '🌞', description: 'พลังโจมตี 2 • คะแนนคำสำเร็จเพิ่ม 8', cost: { wood: 12, stone: 16, crystal: 14 }, words: 3, type: 'weapon', tier: 4, unlockStars: 18 },
    { id: 'wood-pickaxe', name: 'พลั่วนักสำรวจ', emoji: '⛏️', description: 'ได้วัตถุดิบเพิ่ม 1 ต่อการเก็บหนึ่งครั้ง', cost: { wood: 4, stone: 3, crystal: 0 }, words: 1, type: 'tool', tier: 1, unlockStars: 0 },
    { id: 'stone-pickaxe', name: 'พลั่วหินแกร่ง', emoji: '🛠️', description: 'ได้วัตถุดิบเพิ่ม 2 ต่อการเก็บหนึ่งครั้ง', cost: { wood: 6, stone: 9, crystal: 2 }, words: 2, type: 'tool', tier: 2, unlockStars: 5 },
    { id: 'crystal-pickaxe', name: 'พลั่วดาวประกาย', emoji: '🌟', description: 'ได้วัตถุดิบเพิ่ม 3 ต่อการเก็บหนึ่งครั้ง', cost: { wood: 8, stone: 12, crystal: 8 }, words: 3, type: 'tool', tier: 3, unlockStars: 12 },
    { id: 'owl-charm', name: 'เครื่องรางนกฮูก', emoji: '🦉', description: 'นกฮูกมอบคะแนนคำสำเร็จเพิ่ม 3', cost: { wood: 8, stone: 3, crystal: 3 }, words: 1, type: 'pet', tier: 1, unlockStars: 3 },
    { id: 'starlight-charm', name: 'เครื่องรางแสงดาว', emoji: '🌠', description: 'นกฮูกมอบคะแนนคำสำเร็จเพิ่ม 6', cost: { wood: 10, stone: 8, crystal: 10 }, words: 2, type: 'pet', tier: 2, unlockStars: 12 },
    { id: 'garden-banner', name: 'ชุดบล็อกหิน', emoji: '🪨', description: 'ปลดล็อกบล็อกหินสำหรับสร้างค่าย', cost: { wood: 6, stone: 2, crystal: 1 }, words: 1, type: 'cosmetic', tier: 1, unlockStars: 1 },
    { id: 'crystal-lantern', name: 'ชุดบล็อกคริสตัล', emoji: '💠', description: 'ปลดล็อกบล็อกคริสตัลสำหรับสร้างค่าย', cost: { wood: 8, stone: 5, crystal: 6 }, words: 2, type: 'cosmetic', tier: 2, unlockStars: 7 },
    { id: 'hero-crown', name: 'ชุดบล็อกทองคำ', emoji: '👑', description: 'ปลดล็อกบล็อกทองสำหรับสร้างค่าย', cost: { wood: 12, stone: 12, crystal: 12 }, words: 3, type: 'cosmetic', tier: 3, unlockStars: 16 }
  ];

  const achievements = [
    { id: 'first-victory', name: 'ชัยชนะคำแรก', emoji: '⚔️', description: 'ชนะมอนสเตอร์ตัวแรก', metric: 'kills', target: 1 },
    { id: 'meadow-hero', name: 'ผู้กล้าตัวน้อย', emoji: '🛡️', description: 'ชนะมอนสเตอร์ 10 ตัว', metric: 'kills', target: 10 },
    { id: 'monster-friend', name: 'นักผจญภัยรอบโลก', emoji: '🧭', description: 'ชนะมอนสเตอร์ 30 ตัว', metric: 'kills', target: 30 },
    { id: 'first-craft', name: 'ช่างคราฟต์ฝึกหัด', emoji: '🛠️', description: 'คราฟต์ของสำเร็จ 1 ชิ้น', metric: 'crafted', target: 1 },
    { id: 'master-craft', name: 'ช่างคราฟต์ชำนาญ', emoji: '💎', description: 'คราฟต์ของสำเร็จ 6 ชิ้น', metric: 'crafted', target: 6 },
    { id: 'my-own-word', name: 'ฉันทำเองได้', emoji: '🌱', description: 'ฟังและสะกดเองโดยไม่ใช้คำใบ้ 1 รอบ', metric: 'independent', target: 1 },
    { id: 'growing-reader', name: 'เติบโตทุกคำ', emoji: '🌳', description: 'ฟังและสะกดเองโดยไม่ใช้คำใบ้ 20 รอบ', metric: 'independent', target: 20 },
    { id: 'word-collector', name: 'นักสะสมคำ', emoji: '📖', description: 'ฟังและสะกดเอง 20 คำไม่ซ้ำ คำละอย่างน้อย 2 ครั้ง', metric: 'learned', target: 20 },
    { id: 'word-explorer', name: 'คลังคำของฉัน', emoji: '📚', description: 'ฟังและสะกดเอง 60 คำไม่ซ้ำ คำละอย่างน้อย 2 ครั้ง', metric: 'learned', target: 60 },
    { id: 'builder', name: 'บ้านหลังแรก', emoji: '🧱', description: 'วางบล็อกสร้างค่าย 5 ก้อน', metric: 'builds', target: 5 },
    { id: 'score-thousand', name: 'พันประกายคำ', emoji: '✨', description: 'สะสมคะแนนถึง 1,000 คะแนน', metric: 'score', target: 1000 },
    { id: 'boss-hero', name: 'เพื่อนผู้พิทักษ์', emoji: '🏆', description: 'ชนะบอสผู้พิทักษ์ 1 ตัว', metric: 'bosses', target: 1 },
    { id: 'world-hero', name: 'ผู้กล้าสี่อาณาจักร', emoji: '🌈', description: 'ชนะบอสผู้พิทักษ์ครบ 4 ตัว', metric: 'bosses', target: 4 }
  ];

  // Sentence ordering uses manually chosen meaningful chunks. Thai sentence
  // spaces are not inferred from character positions. English punctuation
  // remains attached to its word. Each parts.join(joiner) equals text exactly.
  const sentences = [
    { id: 'sentence-th-01', lang: 'th', text: 'แมวกินปลา', parts: ['แมว', 'กิน', 'ปลา'], joiner: '', level: 1, emoji: '🐈' },
    { id: 'sentence-th-02', lang: 'th', text: 'หมาวิ่งในสวน', parts: ['หมา', 'วิ่ง', 'ใน', 'สวน'], joiner: '', level: 1, emoji: '🐕' },
    { id: 'sentence-th-03', lang: 'th', text: 'นกบินบนฟ้า', parts: ['นก', 'บิน', 'บน', 'ฟ้า'], joiner: '', level: 1, emoji: '🐦' },
    { id: 'sentence-th-04', lang: 'th', text: 'ฉันดื่มน้ำ', parts: ['ฉัน', 'ดื่ม', 'น้ำ'], joiner: '', level: 1, emoji: '💧' },
    { id: 'sentence-th-05', lang: 'th', text: 'ฉันอ่านหนังสือ', parts: ['ฉัน', 'อ่าน', 'หนังสือ'], joiner: '', level: 1, emoji: '📖' },
    { id: 'sentence-th-06', lang: 'th', text: 'พ่อปลูกต้นไม้', parts: ['พ่อ', 'ปลูก', 'ต้นไม้'], joiner: '', level: 1, emoji: '🌳' },
    { id: 'sentence-th-07', lang: 'th', text: 'ลมพัดใบไม้', parts: ['ลม', 'พัด', 'ใบไม้'], joiner: '', level: 1, emoji: '🍃' },
    { id: 'sentence-th-08', lang: 'th', text: 'แม่เก็บดินสอใส่กล่อง', parts: ['แม่', 'เก็บ', 'ดินสอ', 'ใส่', 'กล่อง'], joiner: '', level: 2, emoji: '✏️' },
    { id: 'sentence-th-09', lang: 'th', text: 'ฉันช่วยเพื่อนสร้างบ้าน', parts: ['ฉัน', 'ช่วย', 'เพื่อน', 'สร้าง', 'บ้าน'], joiner: '', level: 2, emoji: '🏠' },
    { id: 'sentence-th-10', lang: 'th', text: 'มังกรนอนในถ้ำ', parts: ['มังกร', 'นอน', 'ใน', 'ถ้ำ'], joiner: '', level: 2, emoji: '🐉' },
    { id: 'sentence-th-11', lang: 'th', text: 'ผู้กล้าใช้กุญแจเปิดหีบ', parts: ['ผู้กล้า', 'ใช้', 'กุญแจ', 'เปิด', 'หีบ'], joiner: '', level: 2, emoji: '🗝️' },
    { id: 'sentence-th-12', lang: 'th', text: 'เราข้ามสะพานไปหาสมบัติ', parts: ['เรา', 'ข้าม', 'สะพาน', 'ไปหา', 'สมบัติ'], joiner: '', level: 2, emoji: '🗺️' },
    { id: 'sentence-en-01', lang: 'en', text: 'The cat is small.', parts: ['The', 'cat', 'is', 'small.'], joiner: ' ', level: 1, emoji: '🐈' },
    { id: 'sentence-en-02', lang: 'en', text: 'My dog can jump.', parts: ['My', 'dog', 'can', 'jump.'], joiner: ' ', level: 1, emoji: '🐕' },
    { id: 'sentence-en-03', lang: 'en', text: 'I can see a bird.', parts: ['I', 'can', 'see', 'a', 'bird.'], joiner: ' ', level: 1, emoji: '🐦' },
    { id: 'sentence-en-04', lang: 'en', text: 'The pig likes the mud.', parts: ['The', 'pig', 'likes', 'the', 'mud.'], joiner: ' ', level: 1, emoji: '🐖' },
    { id: 'sentence-en-05', lang: 'en', text: 'I have a blue hat.', parts: ['I', 'have', 'a', 'blue', 'hat.'], joiner: ' ', level: 1, emoji: '🧢' },
    { id: 'sentence-en-06', lang: 'en', text: 'The fish is in the lake.', parts: ['The', 'fish', 'is', 'in', 'the', 'lake.'], joiner: ' ', level: 1, emoji: '🐟' },
    { id: 'sentence-en-07', lang: 'en', text: 'I like this book.', parts: ['I', 'like', 'this', 'book.'], joiner: ' ', level: 1, emoji: '📖' },
    { id: 'sentence-en-08', lang: 'en', text: 'We build a wooden house.', parts: ['We', 'build', 'a', 'wooden', 'house.'], joiner: ' ', level: 2, emoji: '🏠' },
    { id: 'sentence-en-09', lang: 'en', text: 'A dragon lives in the castle.', parts: ['A', 'dragon', 'lives', 'in', 'the', 'castle.'], joiner: ' ', level: 2, emoji: '🐉' },
    { id: 'sentence-en-10', lang: 'en', text: 'I can help my friend.', parts: ['I', 'can', 'help', 'my', 'friend.'], joiner: ' ', level: 2, emoji: '🤝' },
    { id: 'sentence-en-11', lang: 'en', text: 'We walk across the bridge.', parts: ['We', 'walk', 'across', 'the', 'bridge.'], joiner: ' ', level: 2, emoji: '🌉' },
    { id: 'sentence-en-12', lang: 'en', text: 'A crystal glows in the chest.', parts: ['A', 'crystal', 'glows', 'in', 'the', 'chest.'], joiner: ' ', level: 2, emoji: '💎' }
  ];

  const daily = [window.WORDCRAFT_DAILY_TH, window.WORDCRAFT_DAILY_EN].filter(Boolean);
  for (const pack of daily) {
    for (const [id, skill] of Object.entries(pack.legacySkills || {})) {
      const word = words.find(word => word.id === id);
      if (word) { word.skill = skill; word.tags = [...new Set([...(word.tags || []), 'daily', skill])]; }
    }
  }
  daily.forEach(pack => { words.push(...pack.words); sentences.push(...pack.sentences); });

  window.WORDCRAFT_CONTENT = {
    version: '1.2.0-daily1000',
    words: words,
    biomes: biomes,
    monsters: monsters,
    recipes: recipes,
    achievements: achievements,
    sentences: sentences,
    topicLabels: Object.assign({}, ...daily.map(pack => pack.topicLabels)),
    skillLabels: Object.assign({}, ...daily.map(pack => pack.skillLabels)),
    categories: {
      animals: { name: 'สัตว์', emoji: '🐾' },
      nature: { name: 'ธรรมชาติ', emoji: '🌿' },
      home: { name: 'รอบตัวเรา', emoji: '🏠' },
      actions: { name: 'สิ่งที่เราทำ', emoji: '🙌' },
      adventure: { name: 'ผจญภัย', emoji: '🧭' }
    },
    learningNotes: {
      th: 'ชิ้นคำไทยใช้ฝึกเรียงรูปเขียน ไม่ใช่การแบ่งหน่วยเสียง สระบน–ล่างและวรรณยุกต์คงติดกับพยัญชนะ ฟังคำเต็มเป็นหลัก',
      en: 'English tiles practise letter order. Spoken letter names and isolated text-to-speech letters are not reliable models of phonemes.',
      levels: 'ระดับเป็นกลุ่มเริ่มต้นสำหรับเกม ไม่ใช่ผลประเมินการอ่านหรือหลักสูตรที่ตรวจสอบประสิทธิผลแล้ว'
    }
  };
}());
