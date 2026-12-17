"""Golden readings for every numeric Thai row in the release speech corpus."""
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("wordcraft_spoken_text", ROOT / "tools/wordcraft-spoken-text.py")
SPOKEN = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SPOKEN)

# Deliberately written-out expected readings, independent of the implementation.
# A new numeric curriculum form must be reviewed and added to this list.
NUMERIC_CASES = {
    "10 ชั่วโมง": "สิบ ชั่วโมง",
    "12 หน่วย": "สิบสอง หน่วย",
    "12 หาร 3 ได้ 4 หน่วย และต้องดึงเชือกไกลขึ้นเพื่อยกของสูงเท่าเดิม": "สิบสอง หาร สาม ได้ สี่ หน่วย และต้องดึงเชือกไกลขึ้นเพื่อยกของสูงเท่าเดิม",
    "18 ช่อง": "สิบแปด ช่อง",
    "3 ช่อง": "สาม ช่อง",
    "36 หน่วย": "สามสิบหก หน่วย",
    "4 หน่วย": "สี่ หน่วย",
    "6 คูณ 3 ได้ 18 ช่อง ตามเงื่อนไขแบบจำลองที่ล้อไม่ลื่น": "หก คูณ สาม ได้ สิบแปด ช่อง ตามเงื่อนไขแบบจำลองที่ล้อไม่ลื่น",
    "6 ชั่วโมง": "หก ชั่วโมง",
    "8 ชั่วโมง": "แปด ชั่วโมง",
    "9 ช่อง": "เก้า ช่อง",
    "ก่อนเที่ยงคืน 3 ชั่วโมงครึ่ง หลังเที่ยงคืนอีก 6 ชั่วโมงครึ่ง": "ก่อนเที่ยงคืน สาม ชั่วโมงครึ่ง หลังเที่ยงคืนอีก หก ชั่วโมงครึ่ง",
    "คานชั้นที่ 1 มีจุดหมุนอยู่ระหว่างแรงพยายามกับวัตถุ": "คานชั้นที่ หนึ่ง มีจุดหมุนอยู่ระหว่างแรงพยายามกับวัตถุ",
    "งบสมมติมี 8 เหรียญ": "งบสมมติมี แปด เหรียญ",
    "งบสมมติมี 8 เหรียญสองโครงการใช้ 5 กับ 4 เหรียญควรทำอย่างไร": "งบสมมติมี แปด เหรียญสองโครงการใช้ ห้า กับ สี่ เหรียญควรทำอย่างไร",
    "ชั้นที่ 1": "ชั้นที่ หนึ่ง",
    "ชั้นที่ 2": "ชั้นที่ สอง",
    "ชั้นที่ 3": "ชั้นที่ สาม",
    "ซ่อนค่าใช้จ่าย 1 เหรียญ": "ซ่อนค่าใช้จ่าย หนึ่ง เหรียญ",
    "ตามหลัก 5R": "ตามหลัก ห้า อาร์",
    "ตามหลัก 5Rก่อนรีไซเคิลควรคิดถึงอะไร": "ตามหลัก ห้า อาร์ ก่อนรีไซเคิลควรคิดถึงอะไร",
    "ตื่นเวลา 06:30": "ตื่นเวลา หกนาฬิกา สามสิบนาที",
    "แต่ระบบแนะนำงาน 30 นาที": "แต่ระบบแนะนำงาน สามสิบ นาที",
    "ถ้าไม่ลื่นและหมุน 3 รอบ": "ถ้าไม่ลื่นและหมุน สาม รอบ",
    "นอนเวลา 20:30": "นอนเวลา ยี่สิบนาฬิกา สามสิบนาที",
    "นอนเวลา 20:30 ตื่นเวลา 06:30 ได้นอนกี่ชั่วโมง": "นอนเวลา ยี่สิบนาฬิกา สามสิบนาที ตื่นเวลา หกนาฬิกา สามสิบนาที ได้นอนกี่ชั่วโมง",
    "นัดเวลา 09:00": "นัดเวลา เก้านาฬิกา",
    "นัดเวลา 09:00 เริ่มประชุม 09:10 ข้อใดเป็นข้อเท็จจริง": "นัดเวลา เก้านาฬิกา เริ่มประชุม เก้านาฬิกา สิบนาที ข้อใดเป็นข้อเท็จจริง",
    "นำระยะต่อหนึ่งรอบมารวมกัน 3 ครั้ง": "นำระยะต่อหนึ่งรอบมารวมกัน สาม ครั้ง",
    "นึกถึงไม้กระดก ซึ่งเป็นตัวอย่างคานชั้นที่ 1": "นึกถึงไม้กระดก ซึ่งเป็นตัวอย่างคานชั้นที่ หนึ่ง",
    "บอกว่าใช้ 8 ทั้งที่รวม 9": "บอกว่าใช้ แปด ทั้งที่รวม เก้า",
    "แบ่งแรงต้าน 12 หน่วยเท่า ๆ กันให้เชือก 3 ช่วง": "แบ่งแรงต้าน สิบสอง หน่วยเท่า ๆ กันให้เชือก สาม ช่วง",
    "ปรับแผนให้ไม่เกิน 8 เหรียญ": "ปรับแผนให้ไม่เกิน แปด เหรียญ",
    "ไฟ A ใช้ 9 วัตต์ ไฟ B ใช้ 15 วัตต์": "ไฟ เอ ใช้ เก้า วัตต์ ไฟ บี ใช้ สิบห้า วัตต์",
    "ไฟ A ใช้ 9 วัตต์ ไฟ B ใช้ 15 วัตต์สว่างและเปิดนานเท่ากันแบบใดใช้พลังงานน้อยกว่า": "ไฟ เอ ใช้ เก้า วัตต์ ไฟ บี ใช้ สิบห้า วัตต์สว่างและเปิดนานเท่ากันแบบใดใช้พลังงานน้อยกว่า",
    "มีเชือกพยุง 3 ช่วง": "มีเชือกพยุง สาม ช่วง",
    "มีเวลาเพียง 5 นาที": "มีเวลาเพียง ห้า นาที",
    "มีเวลาเพียง 5 นาทีแต่ระบบแนะนำงาน 30 นาทีควรทำอย่างไร": "มีเวลาเพียง ห้า นาทีแต่ระบบแนะนำงาน สามสิบ นาทีควรทำอย่างไร",
    "รวม 5 กับ 4 ก่อน แล้วเทียบกับวงเงินที่มี": "รวม ห้า กับ สี่ ก่อน แล้วเทียบกับวงเงินที่มี",
    "รวมเป็น 10 ชั่วโมง แบบจำลองนี้ยังไม่หักช่วงที่ตื่นกลางคืน": "รวมเป็น สิบ ชั่วโมง แบบจำลองนี้ยังไม่หักช่วงที่ตื่นกลางคืน",
    "รวมเป็น 9 เหรียญ เกินงบ 8 เหรียญ จึงต้องทบทวนทางเลือกและเปิดเผยเหตุผล": "รวมเป็น เก้า เหรียญ เกินงบ แปด เหรียญ จึงต้องทบทวนทางเลือกและเปิดเผยเหตุผล",
    "รอกอุดมคติรับแรงต้าน 12 หน่วย": "รอกอุดมคติรับแรงต้าน สิบสอง หน่วย",
    "รอกอุดมคติรับแรงต้าน 12 หน่วยมีเชือกพยุง 3 ช่วงต้องออกแรงกี่หน่วย": "รอกอุดมคติรับแรงต้าน สิบสอง หน่วยมีเชือกพยุง สาม ช่วงต้องออกแรงกี่หน่วย",
    "เริ่มช้ากว่านัด 10 นาที": "เริ่มช้ากว่านัด สิบ นาที",
    "เริ่มประชุม 09:10": "เริ่มประชุม เก้านาฬิกา สิบนาที",
    "ล้อหมุนหนึ่งรอบได้ 6 ช่อง": "ล้อหมุนหนึ่งรอบได้ หก ช่อง",
    "ล้อหมุนหนึ่งรอบได้ 6 ช่องถ้าไม่ลื่นและหมุน 3 รอบจะไปได้กี่ช่อง": "ล้อหมุนหนึ่งรอบได้ หก ช่องถ้าไม่ลื่นและหมุน สาม รอบจะไปได้กี่ช่อง",
    "เลือกบ่าย 8 คนมากที่สุด": "เลือกบ่าย แปด คนมากที่สุด",
    "เวลาต่างกัน 10 นาทีเป็นสิ่งที่ตรวจได้ ส่วนการเหมารวมคนเป็นคำตัดสิน": "เวลาต่างกัน สิบ นาทีเป็นสิ่งที่ตรวจได้ ส่วนการเหมารวมคนเป็นคำตัดสิน",
    "สองโครงการใช้ 5 กับ 4 เหรียญ": "สองโครงการใช้ ห้า กับ สี่ เหรียญ",
    "สำรวจสมมติ 20 คน": "สำรวจสมมติ ยี่สิบ คน",
    "สำรวจสมมติ 20 คนเลือกบ่าย 8 คนมากที่สุดควรรายงานอย่างไร": "สำรวจสมมติ ยี่สิบ คนเลือกบ่าย แปด คนมากที่สุดควรรายงานอย่างไร",
    "หลัก 5R เริ่มจากปฏิเสธและลด ก่อนใช้ซ้ำ ซ่อม และรีไซเคิล": "หลัก ห้า อาร์ เริ่มจากปฏิเสธและลด ก่อนใช้ซ้ำ ซ่อม และรีไซเคิล",
}


class SpokenTextTests(unittest.TestCase):
    def test_all_53_numeric_corpus_rows_have_exact_reviewed_readings(self):
        corpus = json.loads((ROOT / "tools/wordcraft-speech-corpus.json").read_text(encoding="utf-8"))
        numeric = {row["text"] for row in corpus if row["lang"] == "th" and re.search(r"[0-9๐-๙]", row["text"])}
        self.assertEqual(len(NUMERIC_CASES), 53)
        self.assertEqual(numeric, set(NUMERIC_CASES))
        for text, expected in NUMERIC_CASES.items():
            with self.subTest(text=text):
                prepared = SPOKEN.prepare_spoken_text("th", text)
                self.assertEqual(prepared["spokenText"], expected)
                self.assertEqual(prepared["synthesisText"], expected + ".")
                self.assertEqual(prepared["key"], "th|" + text)
                self.assertEqual(prepared["text"], text)
                self.assertTrue(prepared["normalized"])
                self.assertFalse(prepared["humanPronunciationReviewed"])
                self.assertNotRegex(prepared["spokenText"], r"[0-9๐-๙A-Za-z]")

    def test_cardinal_place_values_and_thai_final_one(self):
        expected = {0: "ศูนย์", 1: "หนึ่ง", 4: "สี่", 10: "สิบ", 11: "สิบเอ็ด", 12: "สิบสอง",
                    18: "สิบแปด", 20: "ยี่สิบ", 21: "ยี่สิบเอ็ด", 30: "สามสิบ", 31: "สามสิบเอ็ด",
                    36: "สามสิบหก", 100: "หนึ่งร้อย", 101: "หนึ่งร้อยเอ็ด", 110: "หนึ่งร้อยสิบ",
                    201: "สองร้อยเอ็ด", 1001: "หนึ่งพันเอ็ด", 2501: "สองพันห้าร้อยเอ็ด",
                    999999: "เก้าแสนเก้าหมื่นเก้าพันเก้าร้อยเก้าสิบเก้า"}
        for number, reading in expected.items():
            with self.subTest(number=number): self.assertEqual(SPOKEN.thai_cardinal(number), reading)
        for number in (-1, 1000000):
            with self.assertRaises(SPOKEN.UnsupportedSpokenText): SPOKEN.thai_cardinal(number)
        for number in (True, "12", 1.5):
            with self.assertRaises(TypeError): SPOKEN.thai_cardinal(number)

    def test_clocks_keep_24_hour_meaning_and_do_not_read_leading_zero_digits(self):
        expected = {"06:30": "หกนาฬิกา สามสิบนาที", "20:30": "ยี่สิบนาฬิกา สามสิบนาที",
                    "09:00": "เก้านาฬิกา", "09:10": "เก้านาฬิกา สิบนาที", "00:05": "ศูนย์นาฬิกา ห้านาที",
                    "12:00": "สิบสองนาฬิกา", "23:59": "ยี่สิบสามนาฬิกา ห้าสิบเก้านาที", "๐๖:๓๐": "หกนาฬิกา สามสิบนาที"}
        for text, reading in expected.items():
            with self.subTest(clock=text): self.assertEqual(SPOKEN.thai_clock(text), reading)
        for text in ("24:00", "09:60", "9:3", "123:45", "09:10:30", None):
            with self.assertRaises(SPOKEN.UnsupportedSpokenText): SPOKEN.thai_clock(text)
        with self.assertRaises(SPOKEN.UnsupportedSpokenText): SPOKEN.normalize_spoken_text("th", "อัตราส่วน 1:30")

    def test_acronyms_and_letter_labels_have_clear_boundaries(self):
        examples = {"AI": "เอไอ", "AI จะตัดสิน": "เอไอ จะตัดสิน", "โครงงาน AI": "โครงงาน เอไอ",
                    "ก่อนออกแบบโครงงาน AIควรเริ่มจากอะไร": "ก่อนออกแบบโครงงาน เอไอ ควรเริ่มจากอะไร",
                    "จะนำข้อความจาก AIไปติดบอร์ดความรู้ควรทำอะไรก่อน": "จะนำข้อความจาก เอไอ ไปติดบอร์ดความรู้ควรทำอะไรก่อน",
                    "ไฟ A": "ไฟ เอ", "ไฟ B": "ไฟ บี", "หลัก ๕R": "หลัก ห้า อาร์"}
        for text, reading in examples.items():
            with self.subTest(text=text): self.assertEqual(SPOKEN.normalize_spoken_text("th", text), reading)
        for text in ("TRAIN", "RAIL", "MAIN", "BASIC", "Thailand"):
            self.assertEqual(SPOKEN.normalize_spoken_text("th", text), text)
        self.assertEqual(SPOKEN.normalize_spoken_text("en", "AI uses 5R at 09:10."), "AI uses 5R at 09:10.")

    def test_unknown_numeric_formats_require_review_instead_of_wrong_digit_reading(self):
        for text in ("4.5 หน่วย", "1,234 หน่วย", "3/4 ส่วน", "9–12 ชั่วโมง", "3 + 4", "6×3=18",
                     "-3 หน่วย", "A1", "5R2", "007", "วันที่ 17/12/2026", "เวลา 25:00", "เวลา 09:99"):
            with self.subTest(text=text), self.assertRaises(SPOKEN.UnsupportedSpokenText):
                SPOKEN.normalize_spoken_text("th", text)
        self.assertEqual(SPOKEN.normalize_spoken_text("th", "๖ คูณ ๓ ได้ ๑๘ ช่อง"), "หก คูณ สาม ได้ สิบแปด ช่อง")

    def test_transformation_metadata_points_to_the_original_display_text(self):
        text = "ไฟ A ใช้ 9 วัตต์ ไฟ B ใช้ 15 วัตต์"
        prepared = SPOKEN.prepare_spoken_text("th", text)
        self.assertEqual(prepared["normalizationVersion"], "th-spoken-v1")
        self.assertEqual(prepared["normalizationRules"], ["acronym", "number"])
        self.assertEqual([c["source"] for c in prepared["normalizationChanges"]], ["A", "9", "B", "15"])
        for change in prepared["normalizationChanges"]:
            self.assertEqual(text[change["start"]:change["end"]], change["source"])
        self.assertEqual(SPOKEN.prepare_spoken_text("th", "ปลา")["normalizationChanges"], [])

    def test_unchanged_clip_cache_identity_matches_the_existing_builder(self):
        for lang, text, voice in (("en", "cat", "en-US-AriaNeural"), ("th", "ปลา", "th-TH-PremwadeeNeural")):
            prepared = SPOKEN.prepare_spoken_text(lang, text)
            expected = hashlib.sha256((lang + "|" + text + "|" + voice + "|-8%").encode()).hexdigest()[:24]
            self.assertEqual(SPOKEN.cache_token(prepared, voice), expected)
        self.assertEqual(SPOKEN.cache_token(SPOKEN.prepare_spoken_text("en", "cat"), "en-US-AriaNeural"), "6a036cf59b8bf778719fd485")

    def test_changed_reading_or_voice_settings_invalidate_only_the_affected_cache_key(self):
        voice = "th-TH-PremwadeeNeural"
        prepared = SPOKEN.prepare_spoken_text("th", "4 หน่วย")
        token = SPOKEN.cache_token(prepared, voice)
        old = hashlib.sha256(("th|4 หน่วย|" + voice + "|-8%").encode()).hexdigest()[:24]
        self.assertNotEqual(token, old); self.assertRegex(token, r"^[a-f0-9]{24}$")
        self.assertEqual(token, SPOKEN.cache_token(SPOKEN.prepare_spoken_text("th", "4 หน่วย"), voice))
        self.assertNotEqual(token, SPOKEN.cache_token(prepared, voice, pitch="+1Hz"))
        self.assertNotEqual(token, SPOKEN.cache_token(prepared, voice, rate="-10%"))
        self.assertNotEqual(token, SPOKEN.cache_token(prepared, "another-th-voice"))
        self.assertNotEqual(token, SPOKEN.cache_token({**prepared, "normalizationVersion": "th-spoken-v2"}, voice))
        self.assertNotEqual(token, SPOKEN.cache_token({**prepared, "synthesisText": "สี่หน่วย."}, voice))
        same_reading = SPOKEN.prepare_spoken_text("th", "๔ หน่วย")
        self.assertEqual(same_reading["spokenText"], prepared["spokenText"])
        self.assertNotEqual(token, SPOKEN.cache_token(same_reading, voice), "Different lookup keys stay distinct")

    def test_all_release_rows_preserve_identity_and_ordinary_words(self):
        corpus = json.loads((ROOT / "tools/wordcraft-speech-corpus.json").read_text(encoding="utf-8"))
        voices = {"th": "th-TH-PremwadeeNeural", "en": "en-US-AriaNeural"}
        for row in corpus:
            with self.subTest(lang=row["lang"], text=row["text"]):
                prepared = SPOKEN.prepare_spoken_text(row["lang"], row["text"])
                self.assertEqual(prepared["key"], row["lang"] + "|" + row["text"])
                self.assertEqual(prepared["text"], row["text"])
                if row["lang"] == "th": self.assertNotRegex(prepared["spokenText"], r"[0-9๐-๙A-Za-z]")
                if not prepared["normalized"]:
                    expected = hashlib.sha256((prepared["key"] + "|" + voices[row["lang"]] + "|-8%").encode()).hexdigest()[:24]
                    self.assertEqual(SPOKEN.cache_token(prepared, voices[row["lang"]]), expected)
        for text in ("ปลา", "กล้วย", "หนู", "ฉันขอน้ำหน่อย", "ก่อนเที่ยงคืน สามชั่วโมงครึ่ง"):
            self.assertEqual(SPOKEN.normalize_spoken_text("th", text), text)
        self.assertEqual(SPOKEN.prepare_spoken_text("en", "Please help me.")["synthesisText"], "Please help me.")


if __name__ == "__main__":
    unittest.main()
