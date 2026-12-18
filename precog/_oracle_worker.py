"""Standalone oracle worker, executed as `python -I _oracle_worker.py <mode> ...` in a subprocess.

It imports sqlglot from the directory given on the command line (a pristine or swapped temp copy),
so the parent process never imports mutated code. It depends on nothing but the standard library
and that sqlglot copy.

Modes:
  outputs <repo_dir> <cases.json> <out.json>
      -> [{"out": str, "err": bool}, ...] for every case.
  trace <repo_dir> <cases.json> <spec.json> <out.json>
      spec = {"targets": {"<rel>": [line, ...]}, "cases": [idx, ...] | null, "stack": bool}
      -> {"coverage": {"rel:line": [case_idx, ...]},
          "stacks": {"rel:line": {"<case_idx>": [[rel, line, fn], ...]}}}
"""

import json
import logging
import os
import sys


def _transpile(sqlglot, c):
    return sqlglot.transpile(
        c["sql"],
        read=c["src"],
        write=c["dst"],
        pretty=c["pretty"],
        identify=c["identify"],
        unsupported_level=sqlglot.ErrorLevel.IGNORE,
    )[0]


def mode_outputs(repo, cases_path, out_path):
    sys.path.insert(0, repo)
    logging.disable(logging.CRITICAL)
    import sqlglot

    with open(cases_path, encoding="utf-8") as f:
        cases = json.load(f)
    res = []
    for c in cases:
        try:
            res.append({"out": _transpile(sqlglot, c), "err": False})
        except Exception as e:  # noqa: BLE001 - every failure is a recorded behavior
            res.append({"out": f"EXCEPTION: {type(e).__name__}: {str(e)[:120]}", "err": True})
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(res, f)


def mode_trace(repo, cases_path, spec_path, out_path):
    sys.path.insert(0, repo)
    logging.disable(logging.CRITICAL)
    import sqlglot

    with open(cases_path, encoding="utf-8") as f:
        cases = json.load(f)
    with open(spec_path, encoding="utf-8") as f:
        spec = json.load(f)
    want_stack = bool(spec.get("stack"))
    idxs = spec.get("cases")
    if idxs is None:
        idxs = range(len(cases))
    repo_real = os.path.realpath(repo)
    targets = {}
    for rel, lines in spec["targets"].items():
        targets[os.path.realpath(os.path.join(repo, rel))] = (rel, set(lines))
    coverage = {f"{rel}:{ln}": [] for rel, lines in spec["targets"].items() for ln in lines}
    stacks = {k: {} for k in coverage}
    cur_hit = {}
    fn_cache = {}

    def frame_stack(frame):
        hops = []
        f = frame
        while f is not None:
            p = os.path.realpath(f.f_code.co_filename)
            if p.startswith(repo_real + os.sep):
                hops.append([os.path.relpath(p, repo_real).replace(os.sep, "/"), f.f_lineno, f.f_code.co_name])
            f = f.f_back
        hops.reverse()
        return hops

    def tracer(frame, event, arg):
        if event != "call":
            return None
        fn = frame.f_code.co_filename
        info = fn_cache.get(fn)
        if info is False:
            return None
        if info is None:
            rf = os.path.realpath(fn)
            info = targets.get(rf, False)
            fn_cache[fn] = info
            if info is False:
                return None
        rel, lines = info

        def local(f, ev, a):
            if ev == "line" and f.f_lineno in lines:
                key = f"{rel}:{f.f_lineno}"
                if key not in cur_hit:
                    cur_hit[key] = frame_stack(f) if want_stack else None
            return local

        return local

    for idx in idxs:
        cur_hit.clear()
        sys.settrace(tracer)
        try:
            _transpile(sqlglot, cases[idx])
        except Exception:  # noqa: BLE001
            pass
        finally:
            sys.settrace(None)
        for key, st in cur_hit.items():
            coverage[key].append(idx)
            if want_stack:
                stacks[key][str(idx)] = st
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"coverage": coverage, "stacks": stacks if want_stack else {}}, f)


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "outputs":
        mode_outputs(*sys.argv[2:5])
    elif mode == "trace":
        mode_trace(*sys.argv[2:6])
    else:
        raise SystemExit(f"unknown mode {mode}")
