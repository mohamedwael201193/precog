"""Unit tests for precog check CLI (repo packer, citation verifier, pytest generator)."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

from precog import check


class FakeClient:
    def __init__(self, payload: dict) -> None:
        self.payload = payload
        self.calls: list[list[dict[str, str]]] = []

    def predict(self, messages: list[dict[str, str]], schema: dict) -> tuple[dict, dict]:
        self.calls.append(messages)
        receipt = {
            "model": "subq-savant-1.4",
            "request_id": "req_fake_test_001",
            "http_status": 200,
            "prompt_tokens": 1200,
            "cached_tokens": 1000,
            "completion_tokens": 150,
            "total_s": 1.25,
            "est_cost_usd": 0.000105,
            "done_seen": True,
        }
        return self.payload, receipt


def _init_sample_repo(root: Path) -> Path:
    (root / "src").mkdir(parents=True)
    (root / "src" / "calc.py").write_text(
        "def add(a: int, b: int) -> int:\n"
        "    return a + b\n"
        "\n"
        "def divide(a: float, b: float) -> float:\n"
        "    return a / b\n",
        encoding="utf-8",
    )
    (root / "package-lock.json").write_text('{"lockfileVersion": 3}\n', encoding="utf-8")
    (root / "logo.png").write_bytes(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR")
    (root / "binary.dat").write_bytes(b"hello\x00world")
    (root / ".gitignore").write_text("ignored.py\n", encoding="utf-8")
    (root / "ignored.py").write_text("SECRET = 1\n", encoding="utf-8")
    subprocess.run(["git", "init", "-q"], cwd=root, check=True)
    subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=root, check=True)
    subprocess.run(["git", "config", "user.name", "Test User"], cwd=root, check=True)
    subprocess.run(["git", "add", "."], cwd=root, check=True)
    subprocess.run(["git", "commit", "-q", "-m", "initial"], cwd=root, check=True)
    return root


def test_pack_repository_respects_gitignore_and_skips_binaries_lockfiles(tmp_path: Path) -> None:
    repo = _init_sample_repo(tmp_path / "repo")
    packed = check.pack_repository(repo)
    assert "src/calc.py" in packed.files
    assert "package-lock.json" not in packed.files
    assert "logo.png" not in packed.files
    assert "binary.dat" not in packed.files
    assert "ignored.py" not in packed.files
    assert packed.skipped_files == 3
    assert packed.estimated_tokens > 0
    assert len(packed.sha256) == 64


def test_verify_citations_distinguishes_verified_and_unverified(tmp_path: Path) -> None:
    repo = _init_sample_repo(tmp_path / "repo")
    regs = [
        {"id": "REG-01", "file": "src/calc.py", "line": 4, "symbol": "divide"},
        {"id": "REG-02", "file": "src/calc.py", "line": 999, "symbol": "divide"},
        {"id": "REG-03", "file": "src/calc.py", "line": 1, "symbol": "nonexistent_fn"},
        {"id": "REG-04", "file": "src/missing.py", "line": 1, "symbol": "foo"},
        {"id": "REG-05", "file": "../outside.py", "line": 1, "symbol": "escape"},
    ]
    ver = check.verify_citations(repo, regs)
    assert ver["total_citations"] == 5
    assert ver["verified_citations"] == 1
    assert ver["unverified_citations"] == 4
    assert ver["verification_rate"] == pytest.approx(0.2)
    by_id = {d["regression_id"]: d for d in ver["details"]}
    assert by_id["REG-01"]["verified"] is True
    assert by_id["REG-01"]["symbol_near_line"] is True
    assert by_id["REG-02"]["reason"] and "out of range" in by_id["REG-02"]["reason"]
    assert by_id["REG-03"]["reason"] and "not found" in by_id["REG-03"]["reason"]
    assert by_id["REG-04"]["file_exists"] is False
    assert by_id["REG-05"]["reason"] and "escapes" in by_id["REG-05"]["reason"]


def test_run_check_end_to_end_and_generates_runnable_pytest(tmp_path: Path) -> None:
    repo = _init_sample_repo(tmp_path / "repo")
    diff_file = tmp_path / "change.diff"
    diff_file.write_text(
        "--- a/src/calc.py\n"
        "+++ b/src/calc.py\n"
        "@@ -4,2 +4,2 @@\n"
        " def divide(a: float, b: float) -> float:\n"
        "-    return a / b\n"
        "+    return a // b\n",
        encoding="utf-8",
    )
    out_test = tmp_path / "gen" / "test_reg.py"
    fake = FakeClient(
        {
            "has_behavioral_change": True,
            "summary": "divide now performs floor division instead of true division.",
            "regressions": [
                {
                    "id": "REG-01",
                    "severity": "high",
                    "title": "Floor division truncates fractional results",
                    "description": "Changing / to // alters quotient values for non-integer divisions.",
                    "file": "src/calc.py",
                    "line": 4,
                    "symbol": "divide",
                    "example_input": "divide(5, 2)",
                    "before_behavior": "2.5",
                    "after_behavior": "2",
                }
            ],
        }
    )
    result = check.run_check(repo, str(diff_file), out_test=out_test, client=fake)
    assert result["has_behavioral_change"] is True
    assert result["verification"]["verified_citations"] == 1
    assert result["verification"]["unverified_citations"] == 0
    assert out_test.is_file()
    generated_src = out_test.read_text(encoding="utf-8")
    assert "import pytest" in generated_src
    assert "pytest.xfail(" in generated_src
    assert "or True" not in generated_src
    assert "divide(5, 2)" in generated_src
    assert "before_behavior = '2.5'" in generated_src
    assert "after_behavior = '2'" in generated_src
    assert len(fake.calls) == 1
    assert "src/calc.py" in fake.calls[0][1]["content"]

    proc = subprocess.run([sys.executable, "-m", "pytest", "-q", str(out_test)], capture_output=True, text=True)
    assert proc.returncode == 0, proc.stdout + proc.stderr
    assert "xfailed" in proc.stdout.lower()


def test_default_max_corpus_bytes_and_cli_flag() -> None:
    assert check.DEFAULT_MAX_CORPUS_BYTES == 12_800_000
    parser = check.build_parser()
    parsed = parser.parse_args(["--repo", ".", "--diff", "HEAD~1..HEAD", "--max-corpus-bytes", "6400000"])
    assert parsed.max_corpus_bytes == 6_400_000


def test_load_diff_from_git_ref(tmp_path: Path) -> None:
    repo = _init_sample_repo(tmp_path / "repo")
    calc = repo / "src" / "calc.py"
    calc.write_text(calc.read_text(encoding="utf-8").replace("a + b", "a - b"), encoding="utf-8")
    subprocess.run(["git", "commit", "-q", "-am", "flip add"], cwd=repo, check=True)
    diff = check.load_diff(repo, "HEAD~1..HEAD")
    assert "-    return a + b" in diff
    assert "+    return a - b" in diff


def test_empty_diff_short_circuits_without_api_call(tmp_path: Path) -> None:
    repo = _init_sample_repo(tmp_path / "repo")
    empty = tmp_path / "empty.diff"
    empty.write_text("", encoding="utf-8")
    fake = FakeClient({"has_behavioral_change": True, "summary": "unused", "regressions": []})
    result = check.run_check(repo, str(empty), client=fake)
    assert result["has_behavioral_change"] is False
    assert result["receipt"] is None
    assert len(fake.calls) == 0


def test_generate_pytest_for_no_regressions() -> None:
    code = check.generate_pytest_file(
        [],
        {"verified_citations": 0, "total_citations": 0, "details": []},
        "demo",
        "HEAD~1..HEAD",
    )
    assert "test_no_predicted_behavioral_regressions" in code
    compile(code, "test_generated.py", "exec")


def test_cli_json_and_exit_code(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]) -> None:
    repo = _init_sample_repo(tmp_path / "repo")
    empty = tmp_path / "empty.diff"
    empty.write_text("", encoding="utf-8")
    rc = check.main(["--repo", str(repo), "--diff", str(empty), "--json"])
    assert rc == 0
    captured = capsys.readouterr()
    parsed = json.loads(captured.out)
    assert parsed["has_behavioral_change"] is False
