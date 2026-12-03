import unittest
from scripts.parallel_math import generate
from scripts.question_factory import seed, validate


class FactoryTest(unittest.TestCase):
    def test_parallel_math(self):
        for template in ("tiles","discount"):
            for i in range(100):
                item = generate(template,i)
                self.assertEqual(item,generate(template,i))
                validate([item])

    def test_draft_seed(self):
        rows = [generate("tiles",8)]
        sql = list(seed(rows))
        self.assertEqual(sql, list(seed(rows)))
        self.assertIn("'draft'",sql[2])
        self.assertIn("'unverified'",sql[2])
        self.assertEqual(sql[-1],"commit;")

    def test_invalid_keys_and_duplicates(self):
        row = generate("discount",4)
        for batch in ([row,row], [{**row,"answer":4}], [{**row,"options":["a","A","c","d"]}]):
            with self.assertRaises(ValueError):
                validate(batch)
