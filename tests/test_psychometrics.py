import unittest

from scripts.psychometrics import Attempt, analyze_form


class PsychometricsTest(unittest.TestCase):
    keys = {"first-v1": (3, 0), "second-v1": (2, 1)}

    def cohort(self, n=30):
        return [
            Attempt(str(i), {"first-v1": i % 2, "second-v1": 1 - i % 2},
                    {"first-v1": 10 + 2 * (i % 2)})
            for i in range(n)
        ]

    def test_gate_and_valid_perfect_correlation(self):
        small = analyze_form(self.keys, self.cohort(29))
        self.assertIsNone(small["items"]["first-v1"]["statistics"])
        self.assertIsNone(small["kr20"])
        result = analyze_form(self.keys, self.cohort())
        stats = result["items"]["first-v1"]["statistics"]
        self.assertEqual(stats["p_correct"], .5)
        self.assertEqual(stats["distractor_counts"], {1: 15, 2: 0})
        self.assertEqual(stats["distractor_efficiency"], .5)
        self.assertAlmostEqual(stats["corrected_point_biserial"], 1)
        self.assertAlmostEqual(result["kr20"], 1)
        self.assertEqual(stats["mean_response_seconds"], 11)

    def test_partial_forms_and_omission(self):
        group = self.cohort(29) + [Attempt("partial", {"first-v1": None})]
        result = analyze_form(self.keys, group)
        stats = result["items"]["first-v1"]["statistics"]
        self.assertEqual(stats["omissions"], 1)
        self.assertEqual(stats["p_correct"], .5)
        self.assertEqual(stats["exposure_rate"], 1)
        self.assertIsNone(stats["mean_response_seconds"])
        self.assertIsNone(stats["corrected_point_biserial"])
        self.assertIsNone(result["items"]["second-v1"]["statistics"])
        expanded = analyze_form(self.keys, group + [Attempt("extra", {"second-v1": 0})])
        self.assertAlmostEqual(expanded["items"]["first-v1"]["statistics"]["exposure_rate"], 30 / 31)

    def test_constant_scores_and_empty(self):
        group = [Attempt(str(i), {"first-v1": 0, "second-v1": 1}) for i in range(30)]
        result = analyze_form(self.keys, group)
        self.assertIsNone(result["kr20"])
        self.assertIsNone(result["items"]["first-v1"]["statistics"]["corrected_point_biserial"])
        self.assertEqual(analyze_form(self.keys, [])["sample_size"], 0)

    def test_remove_item_from_total(self):
        # Independent binary items: correlation with the total would be positive.
        group = [Attempt(str(i), {"first-v1": i % 2, "second-v1": (i // 2) % 2}) for i in range(32)]
        stats = analyze_form(self.keys, group)["items"]["first-v1"]["statistics"]
        self.assertAlmostEqual(stats["corrected_point_biserial"], 0)

    def test_invalid_inputs(self):
        valid = self.cohort(1)
        for rows in (valid * 2, [Attempt("x", {"first-v1": 3})],
                     [Attempt("x", {"missing": None})],
                     [Attempt("x", {"first-v1": 1}, {"first-v1": float("nan")})]):
            with self.assertRaises(ValueError):
                analyze_form(self.keys, rows)
        with self.assertRaises(ValueError):
            analyze_form(self.keys, [], minimum=1)
