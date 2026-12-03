"""Independent worked answers for the authored pilot math questions.

A prompt change requires a fresh reading of its givens. Reordering options does
not change the expected answer. No calculations use the bank's key or rationale.
"""
import hashlib
import json
import unittest
from fractions import Fraction
from math import gcd, lcm
from pathlib import Path

BANK = Path(__file__).resolve().parents[1] / "private" / "assessment" / "stem.json"


def classify_angle(degrees):
    if degrees < 90:
        return "มุมแหลม"
    if degrees == 90:
        return "มุมฉาก"
    if degrees < 180:
        return "มุมป้าน"
    return "มุมตรง"


def expected_answers():
    minutes = (11 * 60 + 10) - (9 * 60 + 45)
    whole_hours, extra_minutes = divmod(minutes, 60)
    packets, spare = divmod(94, 8)
    readings = [24, 29, 32, 30]
    hours = [8, 10, 12, 14]
    increases = [b - a for a, b in zip(readings, readings[1:])]
    peak = increases.index(max(increases))
    distances = [Fraction(5, 8), Fraction(2, 3), Fraction(3, 4), Fraction(7, 10)]
    # Both lines form a right angle with the same reference line, modulo 180°.
    angle_between_lines = (90 - 90) % 180
    return {
        "a5397b1361430d46": f"{(407265 // 1000 % 10) * 1000:,}",
        "795e8a2c7cdd4b1c": f"{((18651 + 500) // 1000) * 1000:,} ใบ",
        "a7f4f4fd1fee7eea": f"{packets} ซอง เหลือ {spare} เมล็ด",
        "f710967950a7166b": f"{Fraction(3, 4) * 12} ส่วน",
        "b7f2c4945f3e5afd": f"{(275 - 60) / 100:.2f} กิโลกรัม",
        "ea0175c8bb1c969e": f"{whole_hours} ชั่วโมง {extra_minutes} นาที",
        "434f29f257c3dc53": f"{2 * (14 + 9) - 2} เมตร",
        "552e4f880d14fd64": f"{80 - sum([16, 21, 18])} คน",
        "1a531706e803598c": classify_angle(125),
        "517e69c231df9b92": f"{7 * 12 - 35} เล่ม",
        "7b66842ecf10f6d3": f"{Fraction(3, 4) * Fraction(2, 3)} กิโลกรัม",
        "2f0e85c0a3eb3ce3": f"{80 * (1 - Fraction(15, 100))} ผล",
        "8e95dd2c449ef6ff": f"{Fraction('4.5') / Fraction('0.3')} ขวด",
        "1c33eed7f38a212f": f"{12 * 5} ตร.ซม.",
        "da60fda64db674fb": f"{3 * 8 * 5} ลูก",
        "8326d4d8e66dd0cd": f"{(1250 + 450) / 1000:.2f} ลิตร",
        "e897a09dec30ad90": f"{hours[peak]:02}.00–{hours[peak + 1]:02}.00 น.",
        "ab2d0fd5d1fc7b2e": f"{min(distances)} กิโลเมตร",
        "483f6cec6266fa12": {0: "ก ขนานกับ ข", 90: "ก ตั้งฉากกับ ข"}[angle_between_lines],
        "991f9d1af1b7f7d2": f"{Fraction(180, 4) * 7} บาท",
        "a910043a4f8c1223": f"{36 // gcd(36, 48)} ด้าม",
        "cdb8447cd4d4a57d": f"{lcm(8, 12)} วินาที",
        "16bef073af1e1fbd": f"{540 * Fraction(2, 2 + 7)} มิลลิลิตร",
        "06f8862dc83c561e": f"{6 * 25000 / (100 * 1000):g} กิโลเมตร",
        "eeb9cb989501b7b1": f"{Fraction(22, 7) * Fraction(14, 2) ** 2} ตร.ซม.",
        "850489b99329749e": f"{800 * Fraction(80, 100) * Fraction(90, 100)} บาท",
        "d69a8fd41af1f29c": f"{Fraction(2 * 72, 16)} ซม.",
        "2496e9fbd1eebeda": f"{5 + (12 - 1) * 3} ใบ",
        "275e350e5c04fa43": f"{180 * Fraction(80, 360)} คน",
        "4e354dd5724c911c": f"{(5 + Fraction(1, 4)) // Fraction(3, 8)} ท่อน",
    }


class StemMathKeyTest(unittest.TestCase):
    def test_every_math_key_matches_independent_solution(self):
        calculated = expected_answers()
        seen = set()
        for item in json.loads(BANK.read_text(encoding="utf-8")):
            if item["subject"] != "math":
                continue
            fingerprint = hashlib.sha256(item["prompt"].encode("utf-8")).hexdigest()[:16]
            with self.subTest(grade=item["grade"], skill=item["skill"]):
                self.assertNotIn(fingerprint, seen)
                seen.add(fingerprint)
                self.assertIn(fingerprint, calculated)
                answer = calculated[fingerprint]
                self.assertEqual(item["options"].count(answer), 1)
                self.assertEqual(item["options"].index(answer), item["answer"])
        self.assertEqual(seen, set(calculated))
        self.assertEqual(len(seen), 30)
