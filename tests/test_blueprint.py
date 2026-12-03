import unittest
from scripts.exam_blueprint import build_forms
from scripts.parallel_math import generate


class BlueprintTest(unittest.TestCase):
    def test_shortfall_and_pairs(self):
        a = generate("tiles",10)
        b = {**a, "prompt":"นับพื้นที่จากช่องตารางที่แรเงาอย่างไร"}
        quota = [{"subject":"math","skill":a["skill"],"per_form":1}]
        with self.assertRaises(ValueError):
            build_forms([a],4,quota,"pilot")
        draft = build_forms([a,b],4,quota,"pilot")
        self.assertNotEqual(draft["forms"]["after"],draft["forms"]["before"])
        self.assertEqual(draft,build_forms([b,a],4,quota,"pilot"))
        self.assertNotIn("answer", draft["forms"]["before"][0])
