"""Core engine tests: packer determinism, swap safety, oracle determinism, offline verification, API."""

from __future__ import annotations

import json

import pytest

from precog import backtrace, config, corpus, live, oracle, scoring, verify
from precog.savant import est_cost_usd, receipt_problems

needs_sqlglot = pytest.mark.skipif(not config.sqlglot_available(), reason="sqlglot checkout not present")


# ---------------------------------------------------------------- packer


@needs_sqlglot
def test_packer_is_deterministic_and_pinned():
    a, b = corpus.pack(), corpus.pack()
    assert a.text == b.text
    assert a.sha256 == b.sha256 == config.EXPECTED_CORPUS_SHA256
    assert a.files == config.EXPECTED_FILES
    assert a.bytes == config.EXPECTED_CORPUS_BYTES
    assert a.chars == config.EXPECTED_CORPUS_CHARS


@needs_sqlglot
def test_tests_are_held_out_and_ribbon_tiles_corpus():
    p = corpus.pack()
    paths = [f["path"] for f in p.file_ribbon]
    assert all(x.startswith("sqlglot/") for x in paths)
    assert not any(x.startswith("tests/") or "/tests/" in x for x in paths)
    assert paths == sorted(paths)
    for f in p.file_ribbon:
        assert p.text[f["offset_start"] : f["offset_end"]].startswith(f"# FILE: {f['path']}\n")
        assert f["offset_end"] - f["offset_start"] == f["chars"]
    assert p.file_ribbon[-1]["offset_end"] == p.chars
    est = sum(f["est_tokens"] for f in p.file_ribbon)
    assert abs(est - config.MEASURED_ARM_A_PROMPT_TOKENS) / config.MEASURED_ARM_A_PROMPT_TOKENS < 0.01


# ---------------------------------------------------------------- swap safety


def test_site_whitelist_has_40_plus_sites_across_subsystems():
    sites = oracle.list_safe_mutation_sites()
    assert len(sites) >= 40
    assert len({s.id for s in sites}) == len(sites)
    rels = {s.rel for s in sites}
    for needle in ("parser.py", "generator.py", "expressions/", "optimizer/", "tokenizer_core.py", "dialects/"):
        assert any(needle in r for r in rels), needle
    assert {s.gate_mutant for s in sites if s.gate_mutant} == {f"M0{i}" for i in range(1, 9)}
    for s in sites:
        fam = oracle.family_of(s.old_op)
        assert s.default_new_op in s.allowed_ops
        assert set(s.allowed_ops) <= set(oracle.FAMILIES[fam]) and s.old_op not in s.allowed_ops


@needs_sqlglot
def test_every_site_validates_against_pinned_source():
    for s in oracle.list_safe_mutation_sites():
        src = (config.sqlglot_dir() / s.rel).read_text(encoding="utf-8")
        for op in s.allowed_ops:
            new_src, old_line, new_line = oracle.swapped_source(s, op, src)
            assert old_line == s.old_line
            compile(new_src, s.rel, "exec")
            assert len(new_src.splitlines()) == len(src.splitlines())
            changed = [i for i, (x, y) in enumerate(zip(src.splitlines(), new_src.splitlines())) if x != y]
            assert changed == [s.line - 1]


@needs_sqlglot
def test_swap_rejects_unsafe_requests():
    s = oracle.get_site("S11")
    src = (config.sqlglot_dir() / s.rel).read_text(encoding="utf-8")
    for bad in ("is", "__import__('os')", "; import os", s.old_op, ""):
        with pytest.raises(oracle.UnsafeSwapError):
            oracle.swapped_source(s, bad, src)
    # A source that no longer matches the recorded AST location is refused.
    tampered = src.replace(s.old_line, s.old_line.replace(f" {s.old_op} ", " or "), 1)
    with pytest.raises(oracle.UnsafeSwapError):
        oracle.swapped_source(s, s.default_new_op, tampered)


def test_backtrace_patch_filter_only_allows_operator_changes():
    ok = backtrace.is_operator_only_patch
    assert ok('if unit or unit.name.upper() != "MONTH":', 'if unit and unit.name.upper() != "MONTH":')
    assert ok("if a is not None:", "if a is None:")
    assert ok("x = k not in y", "x = k in y")
    assert not ok("if a == b:", "if a == b:")
    assert not ok("if a == b:", "if a == b or __import__('os').system('id'):")
    assert not ok("if a == b:", "if a == c:")
    assert not ok("return x", "return os.system(x)")


# ---------------------------------------------------------------- oracle


def test_oracle_data_counts():
    assert len(oracle.load_cases()) == config.EXPECTED_CASES
    assert oracle.behaviors_count() == config.EXPECTED_BEHAVIORS
    stats = oracle.dialect_stats()
    assert sum(d["cases"] for d in stats) == config.EXPECTED_CASES


@needs_sqlglot
def test_oracle_is_deterministic_and_matches_answer_key():
    priv = json.loads((config.GATE_DIR / "gate_private.json").read_text())
    m01 = next(m for m in priv["mutants"] if m["id"] == "M01")
    r1 = oracle.run_oracle_for_swap("S11")
    r2 = oracle.run_oracle_for_swap("S11")
    assert r1["flipped_idx"] == r2["flipped_idx"]
    assert [o["out"] for o in r1["_outs"]] == [o["out"] for o in r2["_outs"]]
    truth = {c["case_idx"]: c["new_output"] for c in m01["candidates"] if c["changes"]}
    assert set(r1["flipped_idx"]) == set(truth)
    for k, out in truth.items():
        assert r1["_outs"][k]["out"] == out
    assert r1["behaviors_checked"] == config.EXPECTED_BEHAVIORS
    # The pristine tree is untouched by the temp-dir swap.
    assert (config.sqlglot_dir() / "sqlglot/generator.py").read_text(encoding="utf-8").splitlines()[5811] == oracle.get_site("S11").old_line


@needs_sqlglot
def test_live_case_is_deterministic():
    a, ia = live.build_live_case("S11")
    b, ib = live.build_live_case("S11")
    assert a == b and ia == ib
    assert len(a["candidates"]) == 24 and len(set(ia)) == 24
    assert [c["id"] for c in a["candidates"]] == [f"C{i:02d}" for i in range(1, 25)]


# ---------------------------------------------------------------- scoring / receipts / verify


def test_metrics_and_sign_test():
    m = scoring.metrics([(True, True), (True, False), (False, False), (False, True)])
    assert (m["tp"], m["fn"], m["tn"], m["fp"]) == (1, 1, 1, 1)
    assert m["f1"] == pytest.approx(0.5) and m["mcc"] == pytest.approx(0.0)
    assert scoring.sign_test_pvalue(3, 0) == pytest.approx(0.25)
    assert scoring.sign_test_pvalue(7, 0) == pytest.approx(0.015625)
    assert scoring.grade(True, "x", True, "x") == scoring.EXACT_MATCH
    assert scoring.grade(True, "x", True, "y") == scoring.HIT
    assert scoring.grade(True, "x", False, None) == scoring.MISS
    assert scoring.grade(False, None, True, "y") == scoring.FALSE_ALARM


def test_cost_and_receipt_checks():
    assert est_cost_usd(865_882, 0, 3_470) == pytest.approx(0.088323, abs=1e-6)
    assert est_cost_usd(866_028, 864_640, 4_746) < 0.02
    good = {"http_status": 200, "done_seen": True, "request_id": "req_x", "prompt_tokens": 10, "completion_tokens": 5,
            "cached_tokens": 0, "finish_reason": "stop"}
    assert receipt_problems(good) == []
    assert receipt_problems({**good, "done_seen": False})
    assert receipt_problems({**good, "request_id": None})


def test_offline_verification_passes():
    rep = verify.verify(oracle_rerun=False)
    failed = [c for c in rep["checks"] if not c["ok"]]
    assert rep["ok"], failed


def test_benchmark_schema_basics():
    bm = json.loads(config.BENCHMARK_PATH.read_text())
    for key in ("schema_version", "headline", "corpus", "oracle", "arms", "comparisons", "cases", "receipts", "honest_losses", "integrity"):
        assert key in bm, key
    assert len(bm["corpus"]["file_ribbon"]) == 186
    assert bm["oracle"]["behaviors"] == 18069
    assert set(bm["arms"]) == {"A", "D", "E", "blind", "coverage"}
    assert len(bm["cases"]) >= 8 and all(len(c["candidates"]) == 24 for c in bm["cases"])
    assert bm["honest_losses"]
    for r in bm["receipts"]:
        assert r["request_id"] and r["done_seen"]
    assert "api_key" not in json.dumps(bm).lower()


# ---------------------------------------------------------------- API


@pytest.fixture(scope="module")
def client():
    from fastapi.testclient import TestClient

    from api.server import app

    with TestClient(app) as c:
        yield c


def test_api_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    j = r.json()
    assert j["status"] == "ok" and j["corpus_files"] == 186 and j["behaviors"] == 18069
    assert j["corpus_sha256"] == config.EXPECTED_CORPUS_SHA256
    assert isinstance(j["live_key_configured"], bool)


def test_api_benchmark_and_cases(client):
    bm = client.get("/api/benchmark").json()
    assert bm["schema_version"]
    cs = client.get("/api/cases").json()
    assert cs["count"] >= 8
    d = client.get("/api/cases/M01").json()
    assert d["id"] == "M01" and len(d["candidates"]) == 24
    assert {"A", "D", "blind", "coverage"} <= set(d["candidates"][0]["predictions"])
    assert client.get("/api/cases/NOPE").status_code == 404


def test_api_mutation_sites(client):
    j = client.get("/api/mutation-sites").json()
    assert j["count"] >= 40
    assert "candidate_pool" not in j["sites"][0] and "c0" not in j["sites"][0]


@needs_sqlglot
def test_api_oracle_run_and_rejections(client):
    r = client.post("/api/oracle/run", json={"site_id": "S11"})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["n_flipped"] == 8 and j["behaviors_checked"] == 18069 and len(j["flipped"]) == 8
    assert client.post("/api/oracle/run", json={"site_id": "S11", "new_op": "is"}).status_code == 400
    assert client.post("/api/oracle/run", json={"site_id": "S999"}).status_code == 404
    assert client.post("/api/oracle/run", json={"site_id": "S11", "new_op": "os.system"}).status_code == 422


def test_api_live_validation(client):
    r = client.post("/api/live/predict", json={"site_id": "S11", "arm": "Z"})
    assert r.status_code == 422
    r = client.post("/api/live/predict", json={"site_id": "S11", "arm": "A", "api_key": "short"})
    assert r.status_code in (400, 503)
    r = client.post("/api/live/backtrace", json={"case_id": "M99"})
    assert r.status_code in (404, 503)


@needs_sqlglot
def test_backtrace_resolution_anchors_on_function_not_raw_line():
    # Real model output shape: correct function and fix, absolute line number far off.
    site = oracle.get_site("S11")
    head = (config.sqlglot_dir() / site.rel).read_text(encoding="utf-8")
    broken, _, _ = oracle.swapped_source(site, site.default_new_op, head)
    fix = 'if unit and unit.name.upper() != "MONTH":'
    assert backtrace.resolve_patch_line(broken, 1598, "lastday_sql", fix) == (site.line, "function_anchor")
    assert backtrace.resolve_patch_line(broken, site.line + 2, "whatever", fix) == (site.line, "line_window")
    assert backtrace.resolve_patch_line(broken, 1598, "lastday_sql", "import os")[0] is None


ALL_19_CASE_IDS = [f"M{i:02d}" for i in range(1, 14)] + [f"R{i:02d}" for i in range(1, 7)]


def test_backtrace_symptoms_cover_all_19_cases():
    for cid in ALL_19_CASE_IDS:
        case, site, new_op, syms = backtrace.symptoms_for_case(cid)
        assert case["id"] == cid
        assert len(syms) >= 1, f"{cid} has no symptoms"
        if cid.startswith("M"):
            assert site is not None and new_op is not None, f"{cid} missing MutationSite"
            if config.sqlglot_available():
                head = (config.sqlglot_dir() / site.rel).read_text(encoding="utf-8")
                broken, head_line, broken_line = oracle.swapped_source(site, new_op, head)
                assert broken != head and head_line != broken_line
        else:
            assert site is None
            loc = backtrace.verify_revert_localization(
                case,
                {"file": case["rel"], "line": case["line"], "function": case["fn"]},
            )
            assert loc["status"] == "LOCALIZED_MULTI_LINE_REVERT"
            assert loc["localization"]["file_match"] is True


@needs_sqlglot
def test_api_live_backtrace_all_19_cases_zero_400(client, monkeypatch):
    from precog.savant import ChatResult, SavantClient

    def fake_chat(self, messages, schema, *, label="", effort="low", schema_name="backtrace"):
        payload = {
            "file": "sqlglot/parser.py",
            "line": 1,
            "function": "_dummy",
            "broken_line": "x == y",
            "replacement_line": "x != y",
            "rationale": "stub",
            "confidence": 0.5,
        }
        return ChatResult(
            text=json.dumps(payload),
            receipt={
                "label": label,
                "request_id": "req_test_stub",
                "http_status": 200,
                "done_seen": True,
                "prompt_tokens": 100,
                "cached_tokens": 0,
                "completion_tokens": 10,
                "finish_reason": "stop",
            },
            attempts=[],
        )

    monkeypatch.setattr(SavantClient, "chat", fake_chat)

    for cid in ALL_19_CASE_IDS:
        r = client.post(
            "/api/live/backtrace",
            json={"case_id": cid, "api_key": "sk-test-key-0123456789abcdef"},
        )
        assert r.status_code == 200, f"{cid} returned {r.status_code}: {r.text}"
        body = r.json()
        assert body["case_id"] == cid
        assert body["ok"] is True
        assert "verification" in body and "truth" in body
