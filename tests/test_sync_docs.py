"""Post-deadline addendum: corrected statistics and doc sync."""
import importlib.util
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "sync_docs.py"
spec = importlib.util.spec_from_file_location("sync_docs", SCRIPT)
sync_docs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync_docs)


def test_sign_test():
    r = sync_docs.sign_test([(1, 0)] * 6 + [(0, 1)] + [(1, 1)] * 12)
    assert (r["wins"], r["losses"], r["ties"], r["p_two_sided"]) == (6, 1, 12, 0.125)
    assert sync_docs.sign_test([(1, 1)])["p_two_sided"] == 1.0


def test_matches_frozen_sign_test():
    frozen = sync_docs.load(ROOT / "data" / "benchmark.json")["comparisons"]["A_vs_D"]["sign_test_f1"]
    ours = sync_docs.compute()["case_level_sign_tests"]["A_vs_D"]
    assert {k: ours[k] for k in frozen} == frozen


def test_docs_in_sync():
    r = subprocess.run([sys.executable, str(SCRIPT), "--check"], capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr


def test_detects_tampered_row():
    text = (ROOT / "README.md").read_text(encoding="utf-8").replace("$0.309207", "$0.009207")
    assert sync_docs.check_tables(text)
