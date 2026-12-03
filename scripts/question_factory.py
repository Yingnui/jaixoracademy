"""Validate a private editorial batch and optionally emit a transactional draft seed."""
import argparse
import csv
import hashlib
import json
import re
from difflib import SequenceMatcher
from collections import defaultdict
import sys
import unicodedata
import uuid
from collections import Counter
from pathlib import Path

BANK = Path(__file__).resolve().parents[1] / "private" / "assessment"
SUBJECTS = ("math", "science", "thai", "english", "social", "logic")


def normalize(text):
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def load(path):
    if path.suffix == ".csv":
        with path.open(encoding="utf-8-sig", newline="") as stream:
            for row in csv.DictReader(stream):
                yield {**row, "grade": int(row["grade"]), "answer": int(row["answer"]),
                       "options": json.loads(row["options"])}
    else:
        rows = json.loads(path.read_text())
        if not isinstance(rows, list):
            raise ValueError(f"{path.name}: expected a JSON array")
        yield from rows


def validate(rows):
    seen = set()
    by_grams = defaultdict(list)
    for number, q in enumerate(rows, 1):
        if not isinstance(q, dict) or q.get("subject") not in SUBJECTS or q.get("grade") not in (4, 5, 6):
            raise ValueError(f"Item {number}: invalid subject or grade")
        for key in ("prompt", "skill", "explanation"):
            if not isinstance(q.get(key), str) or not q[key].strip():
                raise ValueError(f"Item {number}: missing {key}")
        options = q.get("options")
        if not isinstance(options, list) or len(options) != 4 or not all(isinstance(o, str) and o.strip() for o in options):
            raise ValueError(f"Item {number}: four nonempty text options required")
        if len(set(map(normalize, options))) != 4 or type(q.get("answer")) is not int or not 0 <= q["answer"] < 4:
            raise ValueError(f"Item {number}: invalid options or key")
        prompt = normalize(q["prompt"])
        if prompt in seen:
            raise ValueError(f"Item {number}: duplicate prompt")
        # Normalize numeric parameters to detect a copied template with substituted numbers.
        skeleton = re.sub(r"\d+", "#", prompt)
        grams = {skeleton[i:i+5] for i in range(len(skeleton)-4)}
        hits = Counter(candidate for gram in grams for candidate in by_grams[gram])
        for previous, overlap in hits.items():
            if overlap >= 0.75 * max(1, len(grams)) and SequenceMatcher(None, previous, skeleton, autojunk=False).ratio() >= 0.92:
                raise ValueError(f"Item {number}: near duplicate; review as parallel form separately")
        for gram in grams:
            by_grams[gram].append(skeleton)
        seen.add(prompt)


def quote(value):
    return "'" + str(value).replace("'", "''") + "'"


def seed(rows):
    yield "begin;"
    yield "set local standard_conforming_strings = on;"
    for q in rows:
        question_id = uuid.uuid5(uuid.NAMESPACE_URL, "https://jaixora.com/academy/item/" + normalize(q["prompt"]))
        options = [{"id": str(i), "text": o} for i, o in enumerate(q["options"])]
        skill = q["subject"] + "." + hashlib.sha256(normalize(q["skill"]).encode()).hexdigest()[:16]
        values = [question_id, 1, "ready", f"ป.{q['grade']}", q["subject"], q["skill"], skill, q["skill"],
                  3, "multiple_choice", json.dumps({"question": q["prompt"]}, ensure_ascii=False),
                  json.dumps(options, ensure_ascii=False), json.dumps({"option_id": str(q["answer"])}),
                  q["explanation"], 90, "Jaixora Academy national editorial batch", "unverified", "draft"]
        yield ("insert into academy_private.exam_question_versions "
               "(question_id,version,collection,grade,subject_code,topic,skill_code,skill_label,difficulty,"
               "question_type,prompt,options,correct_answer,explanation,estimated_seconds,source,copyright_status,review_status)"
               " values (" + ",".join(map(quote, values)) + ") on conflict (question_id,version) do nothing;")
    yield "commit;"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", nargs="*", type=Path)
    parser.add_argument("--sql", action="store_true")
    parser.add_argument("--milestone", type=int, choices=(180, 900, 2700, 5400, 9000))
    args = parser.parse_args()
    rows = [r for f in args.files or sorted(BANK.glob("*.json")) for r in load(f)]
    validate(rows)
    counts = Counter((q["grade"], q["subject"]) for q in rows)
    if not rows or (args.milestone and any(counts[g,s] < args.milestone // 18 for g in (4,5,6) for s in SUBJECTS)):
        sys.exit("Batch coverage incomplete")
    if args.sql:
        print("\n".join(seed(rows)))
    else:
        print(f"{len(rows)} draft items passed structural validation across {len(counts)} grade/subject groups")
