"""Build paired draft forms against an explicit per-skill quota."""
import argparse
import hashlib
import json
from pathlib import Path
from collections import defaultdict
from scripts.question_factory import validate


def build_forms(rows, grade, quotas, seed):
    validate(rows)
    if grade not in (4,5,6) or not quotas:
        raise ValueError("Select a grade and at least one skill quota")
    pools = defaultdict(list)
    for row in rows:
        if row["grade"] == grade:
            pools[row["subject"],row["skill"]].append(row)
    forms = {"before":[],"after":[]}
    used = set()
    for quota in quotas:
        group = (quota["subject"],quota["skill"])
        n = quota["per_form"]
        if group in used or type(n) is not int or not 1 <= n <= 100:
            raise ValueError("Each skill must have one positive quota up to 100")
        used.add(group)
        candidates = sorted(pools[group],key=lambda r: hashlib.sha256((seed+"|"+r["prompt"]).encode()).digest())
        if len(candidates) < 2*n:
            raise ValueError(f"{group}: need {2*n} distinct items, found {len(candidates)}")
        for phase, offset in (("before",0),("after",n)):
            forms[phase].extend({"subject":r["subject"],"skill":r["skill"],"prompt":r["prompt"]}
                                for r in candidates[offset:offset+n])
    return {"grade":grade,"status":"draft","forms":forms}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bank",type=Path,nargs="+")
    parser.add_argument("--quotas",type=Path,required=True)
    parser.add_argument("--grade",type=int,required=True)
    parser.add_argument("--seed",required=True)
    args = parser.parse_args()
    rows = [row for path in args.bank for row in json.loads(path.read_text())]
    print(json.dumps(build_forms(rows,args.grade,json.loads(args.quotas.read_text()),args.seed),ensure_ascii=False,indent=2))
