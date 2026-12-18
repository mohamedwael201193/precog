"""Metrics shared by the benchmark exporter, live grading, and offline verification."""

from __future__ import annotations

import math

HIT, MISS, FALSE_ALARM, EXACT_MATCH, CORRECT_REJECT = "HIT", "MISS", "FALSE_ALARM", "EXACT_MATCH", "CORRECT_REJECT"


def metrics(pairs: list[tuple[bool, bool]]) -> dict:
    """pairs = [(ground_truth_changes, predicted_changes), ...]"""
    tp = sum(1 for g, p in pairs if g and p)
    fp = sum(1 for g, p in pairs if not g and p)
    fn = sum(1 for g, p in pairs if g and not p)
    tn = sum(1 for g, p in pairs if not g and not p)
    prec = tp / (tp + fp) if (tp + fp) else 0.0
    rec = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = 2 * prec * rec / (prec + rec) if (prec + rec) else 0.0
    denom = math.sqrt((tp + fp) * (tp + fn) * (tn + fp) * (tn + fn))
    mcc = ((tp * tn) - (fp * fn)) / denom if denom else 0.0
    return {
        "tp": tp, "fp": fp, "fn": fn, "tn": tn, "n": len(pairs), "pos": tp + fn, "pred_pos": tp + fp,
        "precision": prec, "recall": rec, "f1": f1, "mcc": mcc,
    }


def sign_test_pvalue(wins: int, losses: int) -> float:
    """Exact two-sided binomial sign test (p=0.5), ties excluded."""
    n = wins + losses
    if n == 0:
        return 1.0
    k = min(wins, losses)
    return min(1.0, sum(math.comb(n, i) for i in range(k + 1)) * (0.5**n) * 2)


def grade(gt_changes: bool, gt_output: str | None, pred_changes: bool, pred_output: str | None) -> str:
    if gt_changes and pred_changes:
        return EXACT_MATCH if (pred_output is not None and pred_output == gt_output) else HIT
    if gt_changes:
        return MISS
    if pred_changes:
        return FALSE_ALARM
    return CORRECT_REJECT


def exception_type_match(gt_output: str | None, pred_output: str | None) -> bool:
    """`EXCEPTION: AttributeError` matches `EXCEPTION: AttributeError: <msg>` (type-level match)."""
    if not gt_output or not pred_output:
        return False
    if not (gt_output.startswith("EXCEPTION:") and pred_output.startswith("EXCEPTION:")):
        return False
    t = lambda s: s.split(":")[1].strip()  # noqa: E731
    return t(gt_output) == t(pred_output)


def score_case(candidates: list[dict], predictions: list[dict]) -> dict:
    """Grade one case. `candidates` carry ground truth (`changes`, `new_output`, `deep`, `new_is_exception`)."""
    pmap = {p.get("id"): p for p in predictions or []}
    pairs, deep_pairs, grades = [], [], {}
    exact = exact_tot = exact_ne = exact_ne_tot = exc_type = missing = 0
    for c in candidates:
        p = pmap.get(c["id"])
        if p is None:
            missing += 1
        pc = bool(p.get("changes")) if p else False
        po = p.get("new_output") if p else None
        gc = bool(c["changes"])
        pairs.append((gc, pc))
        if c.get("deep"):
            deep_pairs.append((gc, pc))
        g = grade(gc, c.get("new_output"), pc, po)
        grades[c["id"]] = g
        if gc:
            exact_tot += 1
            exact += g == EXACT_MATCH
            if c.get("new_is_exception"):
                exc_type += bool(pc and (g == EXACT_MATCH or exception_type_match(c.get("new_output"), po)))
            else:
                exact_ne_tot += 1
                exact_ne += g == EXACT_MATCH
    return {
        "overall": metrics(pairs),
        "deep": metrics(deep_pairs),
        "exact_hits": exact,
        "exact_total": exact_tot,
        "exact_non_exc_hits": exact_ne,
        "exact_non_exc_total": exact_ne_tot,
        "exception_type_hits": exc_type,
        "missing_preds": missing,
        "grades": grades,
        "_pairs": pairs,
        "_deep_pairs": deep_pairs,
    }


def aggregate(case_scores: list[dict]) -> dict:
    pairs = [p for s in case_scores for p in s["_pairs"]]
    deep = [p for s in case_scores for p in s["_deep_pairs"]]
    tot = lambda k: sum(s[k] for s in case_scores)  # noqa: E731
    et, ent = tot("exact_total"), tot("exact_non_exc_total")
    return {
        "overall": metrics(pairs),
        "deep": metrics(deep),
        "exact": {
            "hits": tot("exact_hits"),
            "total": et,
            "rate": tot("exact_hits") / et if et else 0.0,
            "non_exception_hits": tot("exact_non_exc_hits"),
            "non_exception_total": ent,
            "non_exception_rate": tot("exact_non_exc_hits") / ent if ent else 0.0,
            "exception_type_hits": tot("exception_type_hits"),
            "exception_total": et - ent,
        },
        "missing_preds": tot("missing_preds"),
    }


def paired_comparison(a_scores: list[dict], b_scores: list[dict], key=lambda s: s["overall"]["f1"]) -> dict:
    wins = losses = ties = 0
    for a, b in zip(a_scores, b_scores):
        x, y = key(a), key(b)
        if x > y + 1e-9:
            wins += 1
        elif y > x + 1e-9:
            losses += 1
        else:
            ties += 1
    return {"wins": wins, "losses": losses, "ties": ties, "p_two_sided": sign_test_pvalue(wins, losses)}


def strip_private(score: dict) -> dict:
    return {k: v for k, v in score.items() if not k.startswith("_")}
