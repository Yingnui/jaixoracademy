"""Offline, cohort-local analysis of completed, equally weighted single-choice tests.

Call once per grade, cohort, occasion and immutable test form. Provide one eligible
learner's first completed attempt per row. Keys are item-version IDs. A missing
item was not administered; a presented but unanswered item has value None and
scores zero. Exposure is relative to completed attempts in this cohort only.
"""
from collections import Counter
from dataclasses import dataclass
from math import isfinite
from statistics import StatisticsError, correlation, mean, variance

MIN_LEARNERS = 30  # Operational pilot reporting floor; not a calibration standard.


@dataclass(frozen=True)
class Attempt:
    learner_ref: str  # Local opaque ID used only to detect duplicate learners.
    responses: dict[str, int | None]
    seconds: dict[str, float] | None = None


def analyze_form(keys, attempts, minimum=MIN_LEARNERS):
    """keys maps item-version ID to (choice count, zero-based correct index).

    Corrected point-biserial uses only complete-form administrations so every
    rest score measures the same remaining items. KR-20 uses the same rows.
    """
    if type(minimum) is not int or minimum < MIN_LEARNERS:
        raise ValueError("minimum must be at least 30 learners")
    if not keys:
        raise ValueError("empty form")
    for n, correct in keys.values():
        if type(n) is not int or type(correct) is not int or not 0 <= correct < n or n < 2:
            raise ValueError("invalid answer key")
    attempts = list(attempts)
    seen = set()
    full = []
    for row in attempts:
        if not row.learner_ref or row.learner_ref in seen:
            raise ValueError("expected one attempt per distinct learner")
        seen.add(row.learner_ref)
        if not row.responses or row.responses.keys() - keys.keys():
            raise ValueError("unknown or empty administration")
        for item, choice in row.responses.items():
            if choice is not None and (type(choice) is not int or not 0 <= choice < keys[item][0]):
                raise ValueError("choice out of range")
        for item, seconds in (row.seconds or {}).items():
            if item not in row.responses or type(seconds) not in (float, int) or not isfinite(seconds) or seconds < 0:
                raise ValueError("invalid item duration")
        if row.responses.keys() == keys.keys():
            full.append([int(row.responses[item] == correct) for item, (_, correct) in keys.items()])

    totals = [sum(scores) for scores in full]
    report = {}
    for column, (item, (n_choices, correct)) in enumerate(keys.items()):
        presented = [row for row in attempts if item in row.responses]
        count = len(presented)
        result = {"sample_size": count, "statistics": None}
        report[item] = result
        if count < minimum:
            continue
        choices = Counter(row.responses[item] for row in presented)
        distractors = {i: choices[i] for i in range(n_choices) if i != correct}
        durations = [row.seconds[item] for row in presented if row.seconds and item in row.seconds]
        item_rest = None
        if len(full) >= minimum and len(keys) > 1:
            scores = [row[column] for row in full]
            try:
                item_rest = correlation(scores, [total - score for total, score in zip(totals, scores)])
            except StatisticsError:
                pass  # A constant item or rest score has undefined correlation.
        result["statistics"] = {
            "p_correct": choices[correct] / count,
            "exposure_rate": count / len(attempts),
            "omissions": choices[None],
            "distractor_counts": distractors,
            # Operational definition: share of distractors chosen by >=5% of exposed learners.
            "distractor_efficiency": sum(v / count >= 0.05 for v in distractors.values()) / len(distractors),
            "corrected_point_biserial": item_rest,
            "item_rest_sample_size": len(full),
            "mean_response_seconds": mean(durations) if len(durations) >= minimum else None,
            "timed_sample_size": len(durations),
        }

    reliability = None
    k = len(keys)
    if len(full) >= minimum and k > 1 and variance(totals) > 0:
        # Sample variances use a common denominator. For binary items coefficient
        # alpha equals KR-20, including valid negative estimates.
        reliability = k / (k - 1) * (1 - sum(variance(col) for col in zip(*full)) / variance(totals))
    return {"sample_size": len(attempts), "minimum": minimum, "items": report,
            "complete_form_sample_size": len(full), "kr20": reliability}
