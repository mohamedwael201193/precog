#!/usr/bin/env python3
"""Post-deadline addendum: derive corrected statistics and keep docs in sync.

Reads the frozen Savant 1.4 artifacts (never modifies them) and writes:
  data/addendum/errata_stats.json, web/public/data/errata_stats.json,
  and every <!-- sync:NAME --> ... <!-- /sync --> block in README.md and ERRATA.md.

  python3 scripts/sync_docs.py          # regenerate
  python3 scripts/sync_docs.py --check  # fail on any drift (CI)
"""
from __future__ import annotations

import argparse
import json
import math
from decimal import Decimal, ROUND_HALF_UP
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BENCH = ROOT / "data" / "bench"
OUTS = [ROOT / "data" / "addendum" / "errata_stats.json", ROOT / "web" / "public" / "data" / "errata_stats.json"]
DOCS = ["README.md", "ERRATA.md"]
BLOCK = re.compile(r"(<!-- sync:([a-z0-9_]+) -->\n)(.*?)(<!-- /sync -->)", re.S)


def load(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def sign_test(pairs):
    w = sum(a > b for a, b in pairs)
    l = sum(a < b for a, b in pairs)
    n = w + l
    p = 1.0 if n == 0 else min(1.0, 2 * sum(math.comb(n, k) for k in range(min(w, l) + 1)) / 2**n)
    return {"cases": len(pairs), "wins": w, "losses": l, "ties": len(pairs) - n, "p_two_sided": p}


def fmt_p(p: float) -> str:
    if p >= 0.1:
        return f"{p:.3f}"
    return f"{p:.5f}".rstrip("0") if p < 0.01 else f"{p:.3f}"


def s1(v: float) -> str:
    return str(Decimal(str(v)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def wlt(s) -> str:
    return f"{s['wins']}W/{s['losses']}L/{s['ties']}T"


def compute() -> dict:
    b = load(ROOT / "data" / "benchmark.json")
    e = load(BENCH / "arm_e_complete.json")
    eco = load(BENCH / "ecosystem_3m.json")
    mc = load(BENCH / "stats_mcnemar.json")["cohorts"]
    prs = load(BENCH / "real_prs.json")
    cases = b["cases"]
    mut = [c for c in cases if c["id"].startswith("M")]
    rev = [c for c in cases if c["id"].startswith("R")]
    f1 = lambda c, a: c["arms"][a]["overall"]["f1"]
    pe = e["per_arm_mutant_scores"]

    tests = {
        "A_vs_D": sign_test([(f1(c, "A"), f1(c, "D")) for c in cases]),
        "A_vs_blind": sign_test([(f1(c, "A"), f1(c, "blind")) for c in cases]),
        "A_vs_E_13": sign_test([(pe["A"][k]["overall"]["f1"], pe["E"][k]["overall"]["f1"]) for k in pe["A"]]),
        "A_vs_D_13": sign_test([(f1(c, "A"), f1(c, "D")) for c in mut]),
        "A_vs_blind_13": sign_test([(f1(c, "A"), f1(c, "blind")) for c in mut]),
        "A_vs_D_reverts": sign_test([(f1(c, "A"), f1(c, "D")) for c in rev]),
        "A_vs_blind_reverts": sign_test([(f1(c, "A"), f1(c, "blind")) for c in rev]),
    }
    for t in tests.values():
        t["display"] = wlt(t)
        t["p_display"] = fmt_p(t["p_two_sided"])

    def group(cs):
        out = {"cases": len(cs), "flips": sum(c["n_flips"] for c in cs), "deep_flips": sum(c["n_deep_flips"] for c in cs)}
        for a in ("A", "D", "blind", "coverage"):
            tp = sum(c["arms"][a]["overall"]["tp"] for c in cs)
            fp = sum(c["arms"][a]["overall"]["fp"] for c in cs)
            fn = sum(c["arms"][a]["overall"]["fn"] for c in cs)
            out[a] = {"tp": tp, "fp": fp, "fn": fn, "f1": round(2 * tp / (2 * tp + fp + fn), 4)}
        return out

    def only_a(c, deep):
        return sum(
            1 for x in c["candidates"]
            if x["truth"]["changes"] and (x["truth"]["deep"] or not deep)
            and x["predictions"]["A"]["changes"] and not x["predictions"]["D"]["changes"]
        )

    deep_b = {c["id"]: only_a(c, True) for c in cases}
    all_b = {c["id"]: only_a(c, False) for c in cases}
    top = sorted(deep_b, key=lambda k: -deep_b[k])[:2]

    sa, sd = eco["summary"]["arm_A"], eco["summary"]["arm_D"]
    calls = []
    for c in eco["cases"]:
        ra, rd = c["arms"]["A"]["receipt"], c["arms"]["D"]["receipt"]
        calls.append({"id": c["id"], "warm": ra["cached_tokens"] > 0,
                      "a_cost": ra["est_cost_usd"], "d_cost": rd["est_cost_usd"],
                      "a_s": ra["latency_ms"] / 1000, "d_s": rd["latency_ms"] / 1000})
    warm = [c for c in calls if c["warm"]]
    mean = lambda k: round(sum(c[k] for c in warm) / len(warm), 3)

    oracle = load(ROOT / "data" / "oracle" / "cases.json")
    base = load(ROOT / "data" / "oracle" / "base_outputs.json")
    modules = [d["dialect"] for d in b["oracle"]["dialect_stats"]]
    params = {d for c in oracle for d in (c.get("src"), c.get("dst")) if d}
    extra = {d: sum(1 for c, o in zip(oracle, base) if o["ok"] and d in (c.get("src"), c.get("dst")))
             for d in sorted(params - set(modules)) if re.fullmatch(r"[a-z0-9]+", d)}

    stamped = sorted(r["started_at"] for r in load(BENCH / "receipts.json") if r.get("started_at"))
    s = prs["summary"]
    pr9667 = next(p for p in prs["prs"] if p["pr_number"] == 9667)

    def findings(o):
        if isinstance(o, dict):
            if re.fullmatch(r"R\d+", str(o.get("id", ""))) and "title" in o:
                yield o
            else:
                for v in o.values():
                    yield from findings(v)
        elif isinstance(o, list):
            for v in o:
                yield from findings(v)

    f9667 = list(findings(pr9667["savant_prediction"]))
    return {
        "addendum": "Post-deadline Savant 1.5 addendum, 2026-12-29 UTC. Derived from frozen artifacts at commit 14a2b6d.",
        "frozen_commit": "14a2b6df172da146223d13ec70604260c54a90e4",
        "case_level_sign_tests": tests,
        "groups": {"mutants": group(mut), "reverts": group(rev)},
        "per_flip_mcnemar": {
            "A_vs_D_deep": mc["all_19_cases"]["comparisons"]["A_vs_D"]["deep_flips"]["p_sci"],
            "A_vs_E_deep": mc["matched_13_mutants"]["comparisons"]["A_vs_E"]["deep_flips"]["p_sci"],
            "A_vs_E_all": mc["matched_13_mutants"]["comparisons"]["A_vs_E"]["all_flips"]["p_sci"],
            "A_vs_blind_deep": mc["all_19_cases"]["comparisons"]["A_vs_blind"]["deep_flips"]["p_sci"],
            "deep_a_only": sum(deep_b.values()),
            "all_a_only": sum(all_b.values()),
            "top_cases": sorted(top),
            "top_cases_deep_a_only": sum(deep_b[k] for k in top),
            "top_cases_all_a_only": sum(all_b[k] for k in top),
        },
        "ecosystem": {
            "cases": sa["cases"], "tests": eco["baseline_pytest"]["total_tests"],
            "pytest_s": eco["baseline_pytest"]["elapsed_s"],
            "test_files_in_prompt": eco["corpus"]["counts"]["sqlmesh/tests"],
            "a_total": sa["total_est_cost_usd"], "d_total": sd["total_est_cost_usd"],
            "cost_ratio": round(sa["total_est_cost_usd"] / sd["total_est_cost_usd"], 2),
            "a_mean_s": sa["avg_latency_ms"] / 1000, "d_mean_s": sd["avg_latency_ms"] / 1000,
            "warm_a_mean_s": mean("a_s"), "warm_d_mean_s": mean("d_s"),
            "calls": calls,
        },
        "real_prs": {
            "n": s["n_prs"], "flag_matches": s["change_flag_accuracy"], "always_yes": s["n_behavioral_fixes"],
            "strict": s["verified_citations"], "dual_root": s["verified_citations_dual_root"], "citations": s["total_citations"],
            "pr9667_findings": len(f9667),
            "pr9667_pad_findings": [f["id"] for f in f9667 if f["id"] in {"R5", "R6", "R7", "R8", "R9", "R10"}],
        },
        "oracle": {"modules": len(modules), "runtime_s": b["oracle"]["runtime_s_single_core"], "parameter_only": extra},
        "receipts": {"first_stamped": stamped[0], "last_stamped": stamped[-1], "stamped": len(stamped)},
    }


def blocks(st: dict) -> dict[str, str]:
    b = load(ROOT / "data" / "benchmark.json")
    e = load(BENCH / "arm_e_complete.json")["parity_summary_13_mutants"]
    eco = load(BENCH / "ecosystem_3m.json")
    prs = load(BENCH / "real_prs.json")["summary"]
    t, g, m, x, r = st["case_level_sign_tests"], st["groups"], st["per_flip_mcnemar"], st["ecosystem"], st["real_prs"]
    A, D = b["arms"]["A"], b["arms"]["D"]
    ea, ed = eco["summary"]["arm_A"], eco["summary"]["arm_D"]
    cold = next(c for c in x["calls"] if not c["warm"])
    warm = [c for c in x["calls"] if c["warm"]]
    usd = lambda v: f"\x24{v:.4f}"
    cell = lambda k: f"**{t[k]['display']}**, p = {t[k]['p_display']}"

    rows = [("A_vs_D", "128K retrieval (Arm D)", "All 19 cases"), ("A_vs_E_13", "Agentic grep (Arm E)", "13 mutants"),
            ("A_vs_blind", "No repository (Blind)", "All 19 cases"), ("A_vs_D_13", "128K retrieval (Arm D)", "13 mutants"),
            ("A_vs_D_reverts", "128K retrieval (Arm D)", "6 historical reverts"),
            ("A_vs_blind_reverts", "No repository (Blind)", "6 historical reverts")]
    out = {}
    out["case_stats"] = "| Full context (Arm A) vs | Cases | Wins / losses / ties | Exact two-sided sign test |\n| :--- | :--- | :---: | :---: |\n" + "".join(
        f"| {n} | {c} | {wlt(t[k])} | p = {t[k]['p_display']} |\n" for k, n, c in rows) + (
        f"\nOne observation per case, comparing per-case F1. The lead over retrieval is not significant at the 0.05 level. "
        f"The earlier headline p = {m['A_vs_D_deep']} (vs Arm D on DEEP flips; also {m['A_vs_E_deep']} vs Arm E on DEEP flips, {m['A_vs_E_all']} vs Arm E on all flips, "
        f"{m['A_vs_blind_deep']} vs Blind on DEEP flips) is a per-flip McNemar test. It treats flips from the same case as independent, "
        f"so it overstates the evidence: {' and '.join(m['top_cases'])} supply {m['top_cases_deep_a_only']} of the {m['deep_a_only']} DEEP flips "
        f"that only Arm A caught against Arm D. Source: [\x60data/addendum/errata_stats.json\x60](data/addendum/errata_stats.json).\n")

    grp = lambda k, a: f"{g[k][a]['tp']}/{g[k]['flips']} ({g[k][a]['fp']} FP)"
    out["groups"] = "| Group | Cases | Flips (DEEP) | Arm A caught | Arm D caught | Blind caught |\n| :--- | :---: | :---: | :---: | :---: | :---: |\n" + "".join(
        f"| {n} | {g[k]['cases']} | {g[k]['flips']} ({g[k]['deep_flips']}) | {grp(k, 'A')} | {grp(k, 'D')} | {grp(k, 'blind')} |\n"
        for k, n in (("mutants", "Synthetic mutants"), ("reverts", "Historical reverts")))

    out["arms"] = "| Arm | 19 cases: F1 | Recall | Precision | 13 mutants: F1 | Recall | Precision |\n| :--- | :---: | :---: | :---: | :---: | :---: | :---: |\n"
    for k, n in (("A", "Arm A"), ("D", "Arm D"), ("E", "Arm E"), ("blind", "Blind"), ("coverage", "All-positive control")):
        left = [f"{b['arms'][k]['overall'][q]:.4f}" for q in ("f1", "recall", "precision")] if k != "E" else ["n/a"] * 3
        right = [f"{e[k]['overall'][q]:.4f}" for q in ("f1", "recall", "precision")]
        out["arms"] += f"| {n} | " + " | ".join(left + right) + " |\n"

    out["cost"] = (
        f"- **Full context cost more than retrieval in the 3.005M demonstration.** Total estimated cost was **{usd(x['a_total'])}** against "
        f"**{usd(x['d_total'])}** ({x['cost_ratio']:.2f}x). The two warm calls cost {' and '.join(usd(c['a_cost']) for c in warm)}, against "
        f"{' and '.join(usd(c['d_cost']) for c in warm)} for retrieval on the same cases.\n"
        f"- **Latency depended on the cache.** Over all three calls the mean was {s1(x['a_mean_s'])} s against {s1(x['d_mean_s'])} s. "
        f"The two warm calls averaged {s1(x['warm_a_mean_s'])} s against {s1(x['warm_d_mean_s'])} s; the cold call was slower, "
        f"{s1(cold['a_s'])} s against {s1(cold['d_s'])} s.\n")

    bt = b["backtrace"]["results"]
    restored = lambda a: f"{sum(bool((q.get('verification') or {}).get('restored_all')) for q in bt if q['arm'] == a)}/{sum(q['arm'] == a for q in bt)}"
    out["summary"] = (
        "| Evidence | Scale | Savant 1.4 whole context | Comparison |\n| :--- | :--- | :--- | :--- |\n"
        f"| **Case-level sign test** ([\x60json\x60](data/addendum/errata_stats.json)) | {t['A_vs_D']['cases']} cases | {cell('A_vs_D')} vs retrieval | {cell('A_vs_blind')} vs blind |\n"
        f"| **19-case single repo** ([\x60json\x60](data/benchmark.json)) | {b['corpus']['files']} files · {b['corpus']['real_prompt_tokens']:,} tok · {b['oracle']['behaviors']:,} behaviors | "
        f"**{A['overall']['f1']:.4f} F1** · {A['deep']['recall']*100:.2f}% DEEP recall · {A['exact']['non_exception_hits']}/{A['exact']['non_exception_total']} exact | "
        f"{D['overall']['f1']:.4f} F1 · {D['deep']['recall']*100:.2f}% DEEP recall · {D['exact']['non_exception_hits']}/{D['exact']['non_exception_total']} exact |\n"
        f"| **13-mutant 5-arm** ([\x60json\x60](data/bench/arm_e_complete.json)) | {e['A']['overall']['n']} candidates · {e['A']['deep']['pos']} DEEP | "
        f"**{e['A']['overall']['f1']:.4f} F1** · {e['A']['overall']['precision']*100:.1f}% precision · {e['A']['overall']['mcc']:.4f} MCC | Arm D {e['D']['overall']['f1']:.4f} · Arm E {e['E']['overall']['f1']:.4f} |\n"
        f"| **3.005M demonstration** ([\x60json\x60](data/bench/ecosystem_3m.json)) | {eco['corpus']['total_files']} files · {ea['avg_prompt_tokens']:,} tok · {x['cases']} curated mutations | "
        f"**{ea['micro_f1']:.4f} F1** · {ea['exact_matches']}/{ea['cases']} exact · {usd(x['a_total'])} | {ed['micro_f1']:.4f} F1 · {ed['exact_matches']}/{ed['cases']} exact · {usd(x['d_total'])} |\n"
        f"| **BACKTRACE** ([\x60json\x60](data/bench/backtrace.json)) | {len(b['backtrace']['cases_run'])} mutants, no trace | **{restored('A')} restored** | Arm D {restored('D')} restored |\n"
        f"| **Upstream PRs** ([\x60json\x60](data/bench/real_prs.json)) | {r['n']} PRs · {usd(prs['total_est_cost_usd'])} | "
        f"Yes/no flag {r['flag_matches']}/{r['n']} · citations {r['strict']}/{r['citations']} strict, {r['dual_root']}/{r['citations']} dual-root | Always answering yes scores {r['always_yes']}/{r['n']} |\n")
    return out


# Hand-written figures that must appear verbatim and must equal the computed value.
def expected() -> dict[str, list[str]]:
    st = compute()
    t, g, x, r, m = st["case_level_sign_tests"], st["groups"], st["ecosystem"], st["real_prs"], st["per_flip_mcnemar"]
    b = load(ROOT / "data" / "benchmark.json")
    eco = load(BENCH / "ecosystem_3m.json")["summary"]
    e = load(BENCH / "arm_e_complete.json")["parity_summary_13_mutants"]
    cold = next(c for c in x["calls"] if not c["warm"])
    warm = [c for c in x["calls"] if c["warm"]]
    d4 = lambda v: f"\x24{v:.4f}"
    rv = g["reverts"]
    return {
        "README.md": [f"{x['pytest_s']} s", f"{x['test_files_in_prompt']} ", f"{st['oracle']['modules']} ",
                      f"{r['always_yes']}/{r['n']}", f"{r['strict']}/{r['citations']}", f"{r['dual_root']}/{r['citations']}",
                      f"{eco['arm_A']['warm_calls_cache_hit_rate']*100:.2f}%", f"{b['arms']['A']['overall']['f1']:.4f}"],
        "ERRATA.md": [d4(x["a_total"]), d4(x["d_total"]), f"{x['cost_ratio']:.2f}x", f"{s1(x['a_mean_s'])} s", f"{s1(x['d_mean_s'])} s",
                      f"{s1(x['warm_a_mean_s'])} s", f"{s1(x['warm_d_mean_s'])} s", f"{s1(cold['a_s'])} s", f"{s1(cold['d_s'])} s",
                      *[d4(c[k]) for c in warm for k in ("a_cost", "d_cost")],
                      *[f"{t[k]['display']}, p = {t[k]['p_display']}" for k in ("A_vs_D", "A_vs_E_13", "A_vs_blind")],
                      f"{m['top_cases_deep_a_only']} of the {m['deep_a_only']}", m["A_vs_D_deep"],
                      *[f"{rv[a]['tp']}/{rv['flips']}" for a in ("A", "D", "blind")],
                      st["receipts"]["first_stamped"], f"{x['test_files_in_prompt']} ", f"{r['always_yes']}/{r['n']}",
                      f"{r['strict']}/{r['citations']}", f"{r['dual_root']}/{r['citations']}",
                      *[f"{v}" for v in st["oracle"]["parameter_only"].values()]],
        "docs/readme/precog-banner.svg": [f"{eco['arm_A']['avg_prompt_tokens']:,}", t["A_vs_D"]["display"], f"p = {t['A_vs_D']['p_display']}",
                                          f"{b['arms']['A']['overall']['f1']*100:.2f}%", f"{b['arms']['D']['overall']['f1']*100:.2f}%",
                                          f"{eco['arm_A']['micro_f1']*100:.2f}%", f"{eco['arm_D']['micro_f1']*100:.2f}%",
                                          d4(x["a_total"]), d4(x["d_total"])],
        "docs/readme/benchmark-5arm-ablation.svg": [*[t[k]["display"] for k in ("A_vs_D", "A_vs_E_13", "A_vs_blind", "A_vs_D_13")],
                                                    *[t[k]["p_display"] for k in ("A_vs_D", "A_vs_E_13", "A_vs_blind")],
                                                    *[f"{e[k]['overall']['f1']:.4f}" for k in e],
                                                    *[f"{b['arms'][k]['overall']['f1']:.4f}" for k in ("A", "D", "blind", "coverage")]],
        "docs/readme/benchmark-3m-ecosystem.svg": [d4(x["a_total"]), d4(x["d_total"]), f"{eco['arm_A']['micro_f1']:.4f}", f"{eco['arm_D']['micro_f1']:.4f}"],
    }


BANNED = [r"cheaper than retrieval", r"Compile nothing", r"Predict everything", r"31 (SQL )?dialects", r"31-DIALECT",
          r"4 ?/ ?4 \(100%\)", r"real upstream sqlglot diffs", r"blast radius", r"Zero prior exposure"]


def check_tables(readme: str) -> list[str]:
    errs = []
    b = load(ROOT / "data" / "benchmark.json")
    for c in b["cases"]:
        cols = " | ".join(f"{c['arms'][a]['overall']['f1']:.4f} ({c['arms'][a]['exact_hits']}/{c['n_flips']})" for a in ("A", "D", "blind"))
        row = f"| **{c['id']}** | \x60{c['rel'].removeprefix('sqlglot/')}:{c['line']}\x60 | {c['n_candidates']} / {c['n_flips']} ({c['n_deep_flips']}) | {cols} |"
        if row not in readme:
            errs.append(f"README case row mismatch: {row}")
    rec = {}
    for q in load(BENCH / "receipts.json") + [p["receipt"] for p in load(BENCH / "real_prs.json")["prs"]] + [
            c["arms"][a]["receipt"] for c in load(BENCH / "ecosystem_3m.json")["cases"] for a in "AD"]:
        rec[q["request_id"]] = q
    seen = 0
    for rid, pt, ct, lat, cost in re.findall(r"\| \x60(req_proxy_\w+)\x60 \| ([\d,]+) / ([\d,]+) \| ([\d.]+) s \| \x24([\d.]+) \|", readme):
        seen += 1
        q = rec.get(rid)
        if not q:
            errs.append(f"unknown receipt {rid}")
            continue
        secs = q["latency_ms"] / 1000 if "latency_ms" in q else q["total_s"]
        if (int(pt.replace(",", "")), int(ct.replace(",", ""))) != (q["prompt_tokens"], q["cached_tokens"]) \
                or abs(float(lat) - secs) > 0.051 or abs(float(cost) - q["est_cost_usd"]) > 1e-9:
            errs.append(f"README receipt mismatch: {rid}")
    if seen != len(rec):
        errs.append(f"README lists {seen} receipts, data has {len(rec)}")
    return errs


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    st = compute()
    blob = json.dumps(st, indent=2) + "\n"
    bl = blocks(st)
    errs: list[str] = []
    targets = {p: blob for p in OUTS}
    for d in DOCS:
        p = ROOT / d
        if p.exists():
            targets[p] = BLOCK.sub(lambda mm: mm.group(1) + bl[mm.group(2)] + mm.group(4), p.read_text(encoding="utf-8"))
    for p, txt in targets.items():
        cur = p.read_text(encoding="utf-8") if p.exists() else None
        if cur != txt:
            if args.check:
                errs.append(f"out of sync: {p.relative_to(ROOT)}")
            else:
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(txt, encoding="utf-8")
    for d, needles in expected().items():
        txt = (ROOT / d).read_text(encoding="utf-8")
        errs += [f"{d}: missing computed value {n!r}" for n in needles if n not in txt]
    errs += check_tables((ROOT / "README.md").read_text(encoding="utf-8"))
    surfaces = [ROOT / "README.md", *(ROOT / "docs" / "readme").glob("*.svg"), *(ROOT / "web" / "src").rglob("*.tsx"),
                ROOT / "scripts" / "ecosystem_bench.py"]
    for p in surfaces:
        txt = p.read_text(encoding="utf-8")
        errs += [f"{p.relative_to(ROOT)}: withdrawn claim /{pat}/" for pat in BANNED if re.search(pat, txt, re.I)]
    for err in errs:
        print("FAIL", err)
    if not errs:
        print("OK: docs match data")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
