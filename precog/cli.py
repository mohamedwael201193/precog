"""PRECOG command line.

  precog pack        pack the pinned compiler into one prompt and verify its SHA-256
  precog oracle      list swap sites, or run the deterministic oracle for one swap
  precog run         run a prediction arm on a live swap site (needs SUBQ_API_KEY)
  precog check       predict behavioral regressions across any git repo from a diff
  precog backtrace   reverse-causality localization + oracle-verified patch (needs SUBQ_API_KEY)
  precog verify      zero-key offline verification of the frozen benchmark and receipts
  precog export      rebuild data/benchmark.json from the frozen gate artifacts
  precog serve       start the HTTP API
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import config


def _print(obj) -> None:
    print(json.dumps(obj, indent=2, ensure_ascii=False))


def cmd_pack(a) -> int:
    from . import corpus

    res = corpus.write_pack(Path(a.out)) if a.out else corpus.pack()
    meta = res.meta()
    meta["est_tokens"] = sum(f["est_tokens"] for f in res.file_ribbon)
    _print(meta)
    return 0 if meta["verified"] else 1


def cmd_oracle(a) -> int:
    from . import oracle

    if a.list or not a.site:
        for s in oracle.list_safe_mutation_sites():
            gm = f" [{s.gate_mutant}]" if s.gate_mutant else ""
            print(f"{s.id}  {s.rel}:{s.line:<6} {s.fn:<36} {s.old_op!r:>9} -> {s.allowed_ops}{gm}")
        return 0
    res = oracle.run_oracle_for_swap(a.site, a.op, flip_limit=a.limit)
    out = oracle.public_oracle_result(res)
    if not a.full:
        out.pop("flipped_idx", None)
    _print(out)
    return 0


def cmd_run(a) -> int:
    from . import live

    res = live.live_predict(a.site, a.op, a.arm)
    m = res["metrics"]["overall"]
    print(f"{res['case_id']} arm={a.arm} ok={res['ok']} flips={res['oracle']['n_flipped']} "
          f"P={m['precision']:.3f} R={m['recall']:.3f} F1={m['f1']:.3f} request_id={res['receipt'].get('request_id')}", file=sys.stderr)
    if a.json:
        _print(res)
    return 0 if res["ok"] else 1


def cmd_check(a) -> int:
    from . import check

    argv = ["--repo", a.repo, "--diff", a.diff]
    if a.out_test:
        argv.extend(["--out-test", a.out_test])
    if a.max_corpus_bytes is not None:
        argv.extend(["--max-corpus-bytes", str(a.max_corpus_bytes)])
    if a.as_json:
        argv.append("--json")
    if a.no_fail:
        argv.append("--no-fail")
    return check.main(argv)


def cmd_backtrace(a) -> int:
    from . import backtrace

    res = backtrace.run_backtrace(a.case)
    _print({k: v for k, v in res.items() if k != "receipts"})
    return 0 if res["ok"] else 1


def cmd_verify(a) -> int:
    from . import verify

    rep = verify.verify(oracle_rerun=a.oracle)
    for c in rep["checks"]:
        print(f"[{'PASS' if c['ok'] else 'FAIL'}] {c['name']}: {c['detail']}")
    print("VERIFIED" if rep["ok"] else "VERIFICATION FAILED")
    return 0 if rep["ok"] else 1


def cmd_export(a) -> int:
    from . import export

    bm = export.write_benchmark(
        Path(a.out) if a.out else None,
        with_hops=not a.no_hops,
        gate_only=a.gate,
    )
    _print(bm["headline"])
    return 0


def cmd_serve(a) -> int:
    import uvicorn

    sys.path.insert(0, str(config.ROOT))
    uvicorn.run("api.server:app", host=a.host, port=a.port, reload=False)
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="precog", description="Predict which compiler behaviors a one-line change flips.")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("pack", help="pack the pinned compiler corpus")
    s.add_argument("--out", help="write corpus.txt, corpus_meta.json and file_ribbon.json to this directory")
    s.set_defaults(fn=cmd_pack)

    s = sub.add_parser("oracle", help="list swap sites or run the oracle for one swap")
    s.add_argument("site", nargs="?")
    s.add_argument("op", nargs="?", help="replacement operator (default: the site's surveyed swap)")
    s.add_argument("--list", action="store_true")
    s.add_argument("--limit", type=int, default=50)
    s.add_argument("--full", action="store_true")
    s.set_defaults(fn=cmd_oracle)

    s = sub.add_parser("run", help="run a prediction arm on a live swap site")
    s.add_argument("site")
    s.add_argument("--op")
    s.add_argument("--arm", default="A", choices=["A", "D", "E", "blind"])
    s.add_argument("--json", action="store_true")
    s.set_defaults(fn=cmd_run)

    s = sub.add_parser("check", help="predict behavioral regressions across a full repository")
    s.add_argument("--repo", required=True, help="Path to git repository root.")
    s.add_argument("--diff", required=True, help="Path to unified diff file or git ref/range (e.g. HEAD~1..HEAD).")
    s.add_argument("--out-test", default=None, help="Optional output path for generated pytest regression test scaffold.")
    s.add_argument(
        "--max-corpus-bytes",
        type=int,
        default=12_800_000,
        help="Maximum packed corpus size in bytes (default: 12800000, ~3.2M tokens).",
    )
    s.add_argument("--json", action="store_true", dest="as_json", help="Emit JSON output.")
    s.add_argument("--no-fail", action="store_true", help="Always exit 0 even when high-severity regressions are found.")
    s.set_defaults(fn=cmd_check)

    s = sub.add_parser("backtrace", help="reverse causality from symptoms to file:line + verified patch")
    s.add_argument("case", help="benchmark case id (M01..M13, R01..R06) or site id (S01..)")
    s.set_defaults(fn=cmd_backtrace)

    s = sub.add_parser("verify", help="offline verification of frozen receipts and metrics")
    s.add_argument("--oracle", action="store_true", help="also re-run the oracle on every gate mutant (~45 s)")
    s.set_defaults(fn=cmd_verify)

    s = sub.add_parser("export", help="rebuild data/benchmark.json (19-case bench by default)")
    s.add_argument("--out", help="destination JSON path (default: data/benchmark.json)")
    s.add_argument("--no-hops", action="store_true", help="skip causal-hop tracing")
    s.add_argument("--gate", action="store_true", help="export legacy 8-mutant gate schema instead of 19-case bench")
    s.set_defaults(fn=cmd_export)

    s = sub.add_parser("serve", help="start the HTTP API")
    s.add_argument("--host", default="0.0.0.0")
    s.add_argument("--port", type=int, default=8000)
    s.set_defaults(fn=cmd_serve)

    a = p.parse_args(argv)
    return a.fn(a)


if __name__ == "__main__":
    raise SystemExit(main())
