/* ARSHAVIN WORDCRAFT — original everyday English practice.
 * Adds en-121..en-240 and sentence-en-13..sentence-en-60 without changing
 * the original content or saved IDs. English tiles practise written letter
 * order; whole words and complete sentences are the spoken models.
 * Levels are starting groups for this game, not an assessed reading scale.
 */
(function () {
  'use strict';

  const words = [];
  const sentences = [];
  let wordNumber = 120;
  let sentenceNumber = 12;
  const skill = 'en-daily';

  // Rows: word, Thai meaning, illustration, English example, starting level.
  function addWords(topic, rows) {
    rows.forEach(function (row) {
      const word = row[0];
      words.push({
        id: 'en-' + String(++wordNumber).padStart(3, '0'),
        lang: 'en',
        word: word,
        tiles: Array.from(word),
        meaning: row[1],
        emoji: row[2],
        example: row[3],
        level: row[4],
        category: topic,
        topic: topic,
        skill: skill,
        tags: ['daily', skill, topic],
        say: word,
        syllables: [word]
      });
    });
  }

  // en-121..en-135 — home and things we use each day.
  addWords('home', [
    ['home', 'บ้านหรือที่อยู่อาศัยของเรา', '🏠', 'I walk home with my family.', 2],
    ['room', 'ห้อง', '🚪', 'My room has a small bed.', 2],
    ['table', 'โต๊ะ', '🪑', 'The book is on the table.', 2],
    ['chair', 'เก้าอี้', '🪑', 'I sit on a chair.', 2],
    ['lamp', 'โคมไฟ', '💡', 'The lamp is by my bed.', 1],
    ['clock', 'นาฬิกาสำหรับดูเวลา', '🕒', 'The clock is on the wall.', 2],
    ['shelf', 'ชั้นวางของหนึ่งชั้น', '📚', 'I put my book on the shelf.', 2],
    ['sofa', 'โซฟาหรือเก้าอี้ยาวนุ่ม ๆ', '🛋️', 'We sit on the sofa.', 2],
    ['pillow', 'หมอน', '🛏️', 'My pillow is soft.', 3],
    ['blanket', 'ผ้าห่ม', '🛏️', 'I use a blanket at night.', 3],
    ['towel', 'ผ้าขนหนู', '🧺', 'I dry my hands with a towel.', 2],
    ['soap', 'สบู่', '🧼', 'I wash my hands with soap.', 2],
    ['mirror', 'กระจกเงา', '🪞', 'I see my face in the mirror.', 3],
    ['bathroom', 'ห้องน้ำ', '🚿', 'The bathroom is near my room.', 3],
    ['kitchen', 'ห้องครัว', '🍳', 'We make lunch in the kitchen.', 3]
  ]);

  // en-136..en-150 — meals, drinks, and tableware.
  addWords('food', [
    ['food', 'อาหาร', '🍽️', 'We share our food.', 2],
    ['water', 'น้ำ', '💧', 'May I have some water, please?', 2],
    ['bread', 'ขนมปัง', '🍞', 'I eat bread for breakfast.', 2],
    ['soup', 'ซุปหรือน้ำแกง', '🥣', 'I eat soup with a spoon.', 2],
    ['juice', 'น้ำผลไม้', '🧃', 'This is orange juice.', 2],
    ['cheese', 'เนยแข็ง', '🧀', 'I put cheese on my bread.', 3],
    ['carrot', 'แครอต', '🥕', 'The carrot is orange.', 2],
    ['potato', 'มันฝรั่ง', '🥔', 'I put a potato in the basket.', 3],
    ['tomato', 'มะเขือเทศ', '🍅', 'This tomato is red.', 3],
    ['chicken', 'เนื้อไก่', '🍗', 'I eat chicken with rice.', 3],
    ['noodles', 'เส้นก๋วยเตี๋ยวหรือเส้นบะหมี่', '🍜', 'We have noodles for lunch.', 3],
    ['spoon', 'ช้อน', '🥄', 'Please pass me a spoon.', 2],
    ['fork', 'ส้อม', '🍴', 'I use a fork to eat.', 1],
    ['plate', 'จาน', '🍽️', 'The bread is on the plate.', 2],
    ['bowl', 'ชาม', '🥣', 'The soup is in a bowl.', 2]
  ]);

  // en-151..en-165 — daily routines and times of day.
  addWords('routines', [
    ['wake', 'ตื่นนอน', '🌅', 'I wake up in the morning.', 2],
    ['wash', 'ล้างหรือซักให้สะอาด', '🧼', 'I wash my hands before eating.', 2],
    ['brush', 'แปรง เช่น แปรงฟัน', '🪥', 'I brush my teeth every morning.', 2],
    ['dress', 'แต่งตัว', '👕', 'I dress before breakfast.', 2],
    ['drink', 'ดื่ม', '🥛', 'I drink water from my cup.', 2],
    ['sleep', 'นอนหลับ', '😴', 'I sleep in my bed.', 2],
    ['clean', 'ทำความสะอาด', '🧽', 'I clean the table after lunch.', 2],
    ['tidy', 'จัดให้เป็นระเบียบ', '🧺', 'I tidy my room.', 2],
    ['read', 'อ่าน', '📖', 'I read a story with my family.', 2],
    ['write', 'เขียน', '✍️', 'I write my name on the page.', 2],
    ['open', 'เปิด', '🚪', 'I open my book.', 2],
    ['shut', 'ปิด', '🚪', 'I shut the door quietly.', 1],
    ['morning', 'ตอนเช้า', '🌅', 'I eat breakfast in the morning.', 3],
    ['night', 'กลางคืน', '🌙', 'I can see the moon at night.', 2],
    ['breakfast', 'อาหารเช้า', '🍳', 'I have an egg for breakfast.', 3]
  ]);

  // en-166..en-180 — greetings, requests, and kind conversation.
  addWords('polite', [
    ['hello', 'สวัสดี', '👋', 'Hello, how are you?', 2],
    ['goodbye', 'ลาก่อน', '👋', 'Goodbye, see you tomorrow.', 3],
    ['please', 'คำที่ใช้ขอร้องอย่างสุภาพ เช่น กรุณาหรือโปรด', '🙏', 'Please help me with this word.', 3],
    ['thanks', 'ขอบคุณ', '🤝', 'Thanks for helping me.', 2],
    ['sorry', 'ขอโทษหรือรู้สึกเสียใจที่ทำผิด', '💛', 'I am sorry I dropped your pencil.', 2],
    ['welcome', 'ยินดี เช่น ยินดีต้อนรับหรือด้วยความยินดี', '🤗', 'You are welcome.', 3],
    ['yes', 'ใช่หรือตกลง', '✅', 'Yes, I can help.', 1],
    ['no', 'ไม่หรือไม่ใช่', '🙅', 'No, thank you.', 1],
    ['again', 'อีกครั้ง', '🔁', 'Please say that again.', 2],
    ['borrow', 'ยืมมาใช้แล้วคืน', '📚', 'May I borrow your ruler?', 3],
    ['ask', 'ถามหรือขอ', '🙋', 'May I ask a question?', 1],
    ['give', 'ให้', '🎁', 'I give the book to my friend.', 2],
    ['wait', 'รอ', '⏳', 'Please wait for me.', 2],
    ['take', 'นำไปหรือหยิบไป', '🎒', 'I take my bag to school.', 2],
    ['return', 'คืนสิ่งของหรือกลับไป', '↩️', 'I return the book to my friend.', 3]
  ]);

  // en-181..en-195 — learning together and classroom supplies.
  addWords('school', [
    ['school', 'โรงเรียน', '🏫', 'My school has a library.', 3],
    ['teacher', 'ครู', '🧑‍🏫', 'I ask my teacher for help.', 3],
    ['friend', 'เพื่อน', '🤝', 'My friend likes to draw.', 3],
    ['class', 'ชั้นเรียนหรือกลุ่มผู้เรียน', '🏫', 'Our class reads a story together.', 2],
    ['desk', 'โต๊ะสำหรับเรียนหรือทำงาน', '🪑', 'My pencil is on the desk.', 1],
    ['paper', 'กระดาษ', '📄', 'I draw on a sheet of paper.', 2],
    ['ruler', 'ไม้บรรทัด', '📏', 'I use a ruler to draw a line.', 2],
    ['eraser', 'ยางลบ', '🧽', 'I use an eraser to rub out a mark.', 3],
    ['crayon', 'สีเทียนหนึ่งแท่ง', '🖍️', 'I draw a sun with a yellow crayon.', 3],
    ['page', 'หน้าหนังสือหรือหน้ากระดาษ', '📖', 'I turn to the next page.', 2],
    ['story', 'เรื่องราวหรือนิทาน', '📚', 'We read a story about a rabbit.', 2],
    ['answer', 'คำตอบหรือตอบคำถาม', '💬', 'I know the answer.', 3],
    ['question', 'คำถาม', '❓', 'I have a question.', 3],
    ['count', 'นับ', '🔢', 'I count the blocks.', 2],
    ['learn', 'เรียนรู้', '🌱', 'We learn a new word today.', 2]
  ]);

  // en-196..en-210 — feelings, needs, and positive qualities.
  addWords('feelings', [
    ['happy', 'มีความสุข', '😊', 'I feel happy when we play together.', 2],
    ['sad', 'เศร้า', '😢', 'I feel sad when I miss my friend.', 1],
    ['angry', 'โกรธ', '😠', 'I feel angry, so I take a break.', 2],
    ['tired', 'เหนื่อยหรือง่วงจนอยากพัก', '😴', 'I am tired and need a rest.', 2],
    ['hungry', 'หิว', '😋', 'I am hungry before lunch.', 3],
    ['thirsty', 'กระหายน้ำ', '💧', 'I am thirsty and would like some water.', 3],
    ['scared', 'รู้สึกกลัว', '😟', 'I tell an adult when I feel scared.', 3],
    ['calm', 'สงบ', '😌', 'I feel calm in this quiet room.', 2],
    ['proud', 'ภูมิใจ', '🌟', 'I feel proud of my work.', 2],
    ['kind', 'ใจดีและคำนึงถึงผู้อื่น', '💛', 'My friend is kind to me.', 2],
    ['brave', 'กล้าหาญ', '🦁', 'I feel brave when I try something new.', 2],
    ['worried', 'กังวล', '😟', 'I feel worried, so I ask for help.', 3],
    ['excited', 'ตื่นเต้นอย่างดีใจ', '🤩', 'I am excited to see my friend.', 3],
    ['ready', 'พร้อม', '✅', 'I am ready to learn.', 2],
    ['feel', 'รู้สึก', '💭', 'How do you feel today?', 2]
  ]);

  // en-211..en-225 — places, directions, and asking for safety help.
  addWords('directions', [
    ['left', 'ทางซ้าย', '⬅️', 'Turn left at the door.', 1],
    ['right', 'ทางขวา', '➡️', 'The kitchen is on the right.', 2],
    ['near', 'ใกล้', '📍', 'The park is near my home.', 2],
    ['far', 'ไกล', '🗺️', 'The mountain is far away.', 1],
    ['here', 'ที่นี่', '📍', 'Please sit here.', 2],
    ['there', 'ที่นั่น', '👉', 'My bag is over there.', 2],
    ['under', 'ใต้หรือข้างล่าง', '🪑', 'My shoes are under the chair.', 2],
    ['behind', 'ข้างหลัง', '🌳', 'The ball is behind the tree.', 3],
    ['road', 'ถนน', '🛣️', 'We cross the road with an adult.', 2],
    ['cross', 'ข้าม', '🚶', 'We cross at the crossing.', 2]
  ]);
  addWords('safety', [
    ['stop', 'หยุด', '🛑', 'I stop at the edge of the road.', 1],
    ['slow', 'ช้า', '🐢', 'The bus is slow today.', 2],
    ['safe', 'ปลอดภัย', '🛡️', 'This is a safe place to play.', 2],
    ['careful', 'ระมัดระวัง', '👀', 'I am careful near the road.', 3],
    ['lost', 'หลงทางหรือหาทางกลับไม่พบ', '🧭', 'I am lost, so I ask a teacher for help.', 1]
  ]);

  // en-226..en-240 — games, movement, and taking turns.
  addWords('play', [
    ['play', 'เล่น', '🧩', 'Can I play with you?', 2],
    ['ball', 'ลูกบอล', '⚽', 'Please pass me the ball.', 2],
    ['kite', 'ว่าว', '🪁', 'My kite is in the sky.', 2],
    ['game', 'เกมหรือการเล่นตามกติกา', '🎲', 'We play a game together.', 2],
    ['bike', 'จักรยาน', '🚲', 'I wear a helmet on my bike.', 2],
    ['park', 'สวนสาธารณะ', '🏞️', 'We play in the park.', 1],
    ['swing', 'ชิงช้า', '🛝', 'I sit on the swing.', 2],
    ['slide', 'เครื่องเล่นกระดานลื่น', '🛝', 'I go down the slide.', 2],
    ['team', 'ทีม', '🤝', 'We work together as a team.', 2],
    ['turn', 'ตาหรือรอบที่ได้เล่น', '🔄', 'It is your turn.', 2],
    ['catch', 'รับหรือจับสิ่งที่เคลื่อนมา', '🤲', 'I catch the ball with both hands.', 2],
    ['kick', 'เตะ', '⚽', 'I kick the ball to my friend.', 1],
    ['dance', 'เต้นหรือเต้นรำ', '🎵', 'We dance to the music.', 2],
    ['puzzle', 'เกมปริศนาหรือตัวต่อภาพ', '🧩', 'We finish the puzzle together.', 3],
    ['swim', 'ว่ายน้ำ', '🏊', 'I swim with an adult.', 2]
  ]);

  // Rows: text, manually chosen written parts, Thai meaning, emoji, level.
  // Punctuation stays attached to a word; parts.join(' ') is exactly text.
  function addSentences(topic, rows) {
    rows.forEach(function (row) {
      sentences.push({
        id: 'sentence-en-' + String(++sentenceNumber).padStart(2, '0'),
        lang: 'en',
        text: row[0],
        parts: row[1].split('|'),
        joiner: ' ',
        meaning: row[2],
        emoji: row[3],
        level: row[4],
        category: topic,
        topic: topic,
        skill: skill,
        tags: ['daily', skill, topic],
        say: row[0]
      });
    });
  }

  // sentence-en-13..18 — home.
  addSentences('home', [
    ['This is my room.', 'This|is|my|room.', 'นี่คือห้องของฉัน', '🚪', 1],
    ['The towel is on the shelf.', 'The|towel|is|on|the|shelf.', 'ผ้าขนหนูอยู่บนชั้นวาง', '🧺', 2],
    ['My shoes are under the chair.', 'My|shoes|are|under|the|chair.', 'รองเท้าของฉันอยู่ใต้เก้าอี้', '👟', 2],
    ['Please close the door.', 'Please|close|the|door.', 'ช่วยปิดประตูให้หน่อย', '🚪', 1],
    ['I put my toys in the box.', 'I|put|my|toys|in|the|box.', 'ฉันเก็บของเล่นของฉันใส่กล่อง', '📦', 2],
    ['The lamp is by my bed.', 'The|lamp|is|by|my|bed.', 'โคมไฟอยู่ข้างเตียงของฉัน', '💡', 2]
  ]);

  // sentence-en-19..24 — food and mealtime requests.
  addSentences('food', [
    ['I would like some water, please.', 'I|would|like|some|water,|please.', 'ฉันขอน้ำหน่อย', '💧', 2],
    ['May I have some soup?', 'May|I|have|some|soup?', 'ฉันขอซุปหน่อยได้ไหม', '🥣', 2],
    ['I eat breakfast in the kitchen.', 'I|eat|breakfast|in|the|kitchen.', 'ฉันกินอาหารเช้าในห้องครัว', '🍳', 2],
    ['Please pass me a spoon.', 'Please|pass|me|a|spoon.', 'ช่วยส่งช้อนให้ฉันหน่อย', '🥄', 2],
    ['The bread is on the plate.', 'The|bread|is|on|the|plate.', 'ขนมปังอยู่บนจาน', '🍞', 2],
    ['We share the noodles.', 'We|share|the|noodles.', 'เราแบ่งก๋วยเตี๋ยวกันกิน', '🍜', 1]
  ]);

  // sentence-en-25..30 — everyday routines.
  addSentences('routines', [
    ['I wash my hands before breakfast.', 'I|wash|my|hands|before|breakfast.', 'ฉันล้างมือก่อนกินอาหารเช้า', '🧼', 2],
    ['I brush my teeth every morning.', 'I|brush|my|teeth|every|morning.', 'ฉันแปรงฟันทุกเช้า', '🪥', 2],
    ['I get dressed in the morning.', 'I|get|dressed|in|the|morning.', 'ฉันแต่งตัวในตอนเช้า', '👕', 2],
    ['I read before I sleep.', 'I|read|before|I|sleep.', 'ฉันอ่านหนังสือก่อนนอน', '📖', 2],
    ['I tidy my room.', 'I|tidy|my|room.', 'ฉันจัดห้องให้เป็นระเบียบ', '🧺', 1],
    ['It is time for bed.', 'It|is|time|for|bed.', 'ถึงเวลาเข้านอนแล้ว', '🛏️', 1]
  ]);

  // sentence-en-31..36 — polite conversation and asking for help.
  addSentences('polite', [
    ['Can I borrow your pencil, please?', 'Can|I|borrow|your|pencil,|please?', 'ฉันขอยืมดินสอของคุณหน่อยได้ไหม', '✏️', 2],
    ['Thank you for your help.', 'Thank|you|for|your|help.', 'ขอบคุณที่ช่วยฉัน', '🤝', 1],
    ['I am sorry.', 'I|am|sorry.', 'ฉันขอโทษ', '💛', 1],
    ['Excuse me, may I come in?', 'Excuse|me,|may|I|come|in?', 'ขอโทษนะ ขอฉันเข้าไปได้ไหม', '🚪', 2],
    ['Could you say that again, please?', 'Could|you|say|that|again,|please?', 'ช่วยพูดอีกครั้งได้ไหม', '👂', 2],
    ['You are welcome.', 'You|are|welcome.', 'ด้วยความยินดี', '🤗', 1]
  ]);

  // sentence-en-37..42 — learning at school or at home.
  addSentences('school', [
    ['I am ready to learn.', 'I|am|ready|to|learn.', 'ฉันพร้อมที่จะเรียนรู้', '🌱', 1],
    ['Please write your name.', 'Please|write|your|name.', 'ช่วยเขียนชื่อของคุณด้วย', '✍️', 1],
    ['May I ask a question?', 'May|I|ask|a|question?', 'ฉันขอถามคำถามได้ไหม', '🙋', 2],
    ['Can you help me read this?', 'Can|you|help|me|read|this?', 'ช่วยฉันอ่านตรงนี้ได้ไหม', '📖', 2],
    ['I keep my ruler in my bag.', 'I|keep|my|ruler|in|my|bag.', 'ฉันเก็บไม้บรรทัดไว้ในกระเป๋า', '📏', 2],
    ['We take turns to answer.', 'We|take|turns|to|answer.', 'เราผลัดกันตอบ', '💬', 2]
  ]);

  // sentence-en-43..48 — saying how we feel and what we need.
  addSentences('feelings', [
    ['I feel happy today.', 'I|feel|happy|today.', 'วันนี้ฉันรู้สึกมีความสุข', '😊', 1],
    ['I am tired.', 'I|am|tired.', 'ฉันรู้สึกเหนื่อย', '😴', 1],
    ['I feel a little worried.', 'I|feel|a|little|worried.', 'ฉันรู้สึกกังวลนิดหน่อย', '😟', 2],
    ['I need a short rest.', 'I|need|a|short|rest.', 'ฉันต้องการพักสักครู่', '😌', 1],
    ['I feel proud of my work.', 'I|feel|proud|of|my|work.', 'ฉันภูมิใจในผลงานของฉัน', '🌟', 2],
    ['Can we talk about it?', 'Can|we|talk|about|it?', 'เราคุยกันเรื่องนี้ได้ไหม', '💬', 2]
  ]);

  // sentence-en-49..54 — directions, staying together, and help requests.
  addSentences('directions', [
    ['Where is the bathroom?', 'Where|is|the|bathroom?', 'ห้องน้ำอยู่ที่ไหน', '🚿', 2],
    ['Turn left at the door.', 'Turn|left|at|the|door.', 'เลี้ยวซ้ายตรงประตู', '⬅️', 2],
    ['The park is near my home.', 'The|park|is|near|my|home.', 'สวนสาธารณะอยู่ใกล้บ้านของฉัน', '🏞️', 2]
  ]);
  addSentences('safety', [
    ['We cross with an adult.', 'We|cross|with|an|adult.', 'เราข้ามถนนพร้อมผู้ใหญ่', '🚶', 2],
    ['I stay with my family.', 'I|stay|with|my|family.', 'ฉันอยู่กับครอบครัวของฉัน', '🧑‍🧑‍🧒', 2],
    ['Please help me find my family.', 'Please|help|me|find|my|family.', 'ช่วยฉันหาครอบครัวของฉันหน่อย', '🤝', 2]
  ]);

  // sentence-en-55..60 — friendly play and trying again.
  addSentences('play', [
    ['Can I play with you?', 'Can|I|play|with|you?', 'ฉันขอเล่นด้วยได้ไหม', '🧩', 1],
    ['It is your turn.', 'It|is|your|turn.', 'ถึงตาของคุณแล้ว', '🔄', 1],
    ['Please pass me the ball.', 'Please|pass|me|the|ball.', 'ช่วยส่งลูกบอลให้ฉันหน่อย', '⚽', 2],
    ['We play together at the park.', 'We|play|together|at|the|park.', 'เราเล่นด้วยกันที่สวนสาธารณะ', '🏞️', 2],
    ['I like this puzzle.', 'I|like|this|puzzle.', 'ฉันชอบเกมปริศนานี้', '🧩', 1],
    ['Let us try again.', 'Let|us|try|again.', 'เรามาลองกันอีกครั้งเถอะ', '🔁', 1]
  ]);

  window.WORDCRAFT_DAILY_EN = {
    words: words,
    sentences: sentences,
    topicLabels: {
      home: 'บ้านและของใช้',
      food: 'อาหารและเครื่องดื่ม',
      routines: 'กิจวัตรประจำวัน',
      polite: 'คำสุภาพและการขอความช่วยเหลือ',
      school: 'โรงเรียนและการเรียนรู้',
      feelings: 'ความรู้สึกและความต้องการ',
      directions: 'สถานที่และทิศทาง',
      safety: 'ความปลอดภัย',
      play: 'การเล่นและการแบ่งกันเล่น'
    },
    skillLabels: {
      'en-daily': 'English ในชีวิตประจำวัน'
    }
  };
}());
