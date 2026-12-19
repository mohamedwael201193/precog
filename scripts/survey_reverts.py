"""Survey real historical `fix(...)` commits: reverse-apply each fix's source-only diff on the pinned tree
and count how many of the 18,069 behaviors flip. No model is involved.

usage: python scripts/survey_reverts.py <sqlglot_history_clone> <out.json> [max_commits]
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from precog import config, oracle  # noqa: E402

PIN = config.SQLGLOT_COMMIT


def git(hist, *args, check=True):
    return subprocess.run(["git", "-C", hist, *args], capture_output=True, text=True, check=check).stdout


def source_patch(hist, sha):
    # only python source under sqlglot/ (tests, docs, rust are excluded)
    return git(hist, "show", "--format=", "--no-color", sha, "--", "sqlglot/*.py")


def try_commit(hist, sha, subject):
    rec = {"sha": sha, "subject": subject}
    patch = source_patch(hist, sha)
    if not patch.strip():
        return {**rec, "status": "no_python_source_change"}
    with tempfile.TemporaryDirectory(prefix="precog-rv-") as td:
        root = Path(td)
        shutil.copytree(config.sqlglot_dir() / "sqlglot", root / "sqlglot", ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.so"))
        pf = root / "fix.patch"
        pf.write_text(patch)
        chk = subprocess.run(["git", "apply", "-R", "--check", str(pf)], capture_output=True, text=True, cwd=root)
        if chk.returncode != 0:
            return {**rec, "status": "reverse_apply_failed", "err": chk.stderr[:200]}
        subprocess.run(["git", "apply", "-R", str(pf)], check=True, cwd=root)
        try:
            outs = oracle.run_outputs(root)
        except Exception as e:  # noqa: BLE001
            return {**rec, "status": "oracle_error", "err": str(e)[:200]}
        flipped = oracle.flips_between(oracle.load_base_outputs(), outs)
        files = sorted({l[6:] for l in patch.splitlines() if l.startswith("+++ b/")})
        return {**rec, "status": "ok", "n_flipped": len(flipped), "flipped_idx": flipped[:60], "files": files,
                "n_exceptions": sum(1 for k in flipped if outs[k]["err"]), "patch_lines": len(patch.splitlines())}


def main():
    hist, out = sys.argv[1], sys.argv[2]
    mx = int(sys.argv[3]) if len(sys.argv) > 3 else 200
    log = git(hist, "log", "--format=%H\t%s", "--no-merges", PIN, "-n", "600").splitlines()
    commits = [tuple(l.split("\t", 1)) for l in log if l.split("\t", 1)[1].startswith("fix")][:mx]
    print(f"{len(commits)} fix commits", file=sys.stderr)
    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(lambda c: try_commit(hist, *c), commits))
    Path(out).write_text(json.dumps(res, indent=1))
    ok = [r for r in res if r["status"] == "ok"]
    print("status counts:", {s: sum(1 for r in res if r["status"] == s) for s in {r["status"] for r in res}}, file=sys.stderr)
    print("in 2..15:", sum(1 for r in ok if 2 <= r["n_flipped"] <= 15), file=sys.stderr)


if __name__ == "__main__":
    main()
