# PRECOG

**Predict which compiler behaviors a one-line change will flip before you run a single test.**

PRECOG packs the entire `tobymao/sqlglot` compiler (186 files, 3.43 MB, **865,882 measured prompt tokens**)
into one long-context prompt for SubQ Savant 1.4. It then asks the model which of 24 real SQL
transpilations a change will break, and what each will output instead. Every prediction is graded
against a deterministic oracle of **18,069 real behaviors** from sqlglot's own `tests/dialects` suite.
That suite is held out of the prompt entirely.

## Frozen 8-mutant gate (all numbers reproducible offline)

| Arm | Context | F1 | Deep recall | Exact new output |
|---|---|---|---|---|
| **A: whole compiler** | 186 files, ~866K tokens, 1 cached call | **0.990** | **97.7%** | **33/51** (33/34 non-exception) |
| D: 128K grep + BM25 | function, class header, grep +/-40, BM25 | 0.841 | 67.4% | 17/51 |
| Blind | diff only, 0 repo tokens | 0.426 | 48.8% | 9/51 |
| Coverage trace | deterministic | 0.420 | 100% (by construction) | 0/51 |

Both A and D reached 100% precision, so the entire gap is recall on *deep* behaviors: those that
share no keyword with the mutated function, sit outside the matching dialect file, and that BM25 does
not surface. Warm Arm A calls had **99.8% of the 866K prompt tokens served from the prefix cache**,
at about $0.012 per call at list price.

The losses are reported in `benchmark.json → honest_losses`. The F1 lead (+14.92 pts) fell just
short of the pre-registered +15 bar. With 8 mutants, the sign test (3 wins, 5 ties, 0 losses) gives
p = 0.25. Warm latency had a median of 54 s, which missed the 25 s target.

## Layout

```
precog/            engine
  corpus.py        deterministic, SHA-256-pinned packer + 186-file ribbon
  oracle.py        18,069-behavior oracle, AST-validated operator-swap whitelist, causal hops
  _oracle_worker.py  isolated subprocess that imports a temp copy of sqlglot
  savant.py        streaming SubQ Savant 1.4 client with full receipts
  arms.py          Arms A, D, E (agentic grep/read_file), Blind, Coverage
  backtrace.py     BACKTRACE: symptoms -> file:line + oracle-verified operator patch
  live.py          live 24-candidate cases + grading
  export.py        frozen benchmark export      verify.py  zero-key verification
  cli.py           `precog` command
api/server.py      FastAPI service
data/benchmark.json  frozen benchmark (schema: data/SCHEMA.md)
data/gate/         frozen predictions, receipts, SHA-pinned answer key
data/oracle/       18,328 extracted cases + HEAD outputs
data/mutation_sites.json  48 curated swap sites
```

## Quick start

```bash
pip install -r requirements-dev.txt
bash scripts/fetch_sqlglot.sh            # sqlglot @ 092da63c -> data/sqlglot_clone
python -m precog pack                    # verifies sha256 966d014c...
python -m precog verify --oracle         # zero-key: receipts, metrics, oracle re-runs
python -m precog oracle --list           # 48 safe swap sites
python -m precog oracle S11              # run all 18,069 behaviors on one swap (~5 s)
SUBQ_API_KEY=... python -m precog run S11 --arm A
SUBQ_API_KEY=... python -m precog backtrace M01
python -m precog serve --port 8000
pytest
```

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | corpus files + SHA-256, behaviors, `live_key_configured` |
| GET | `/api/benchmark` | the frozen `data/benchmark.json` |
| GET | `/api/cases`, `/api/cases/{id}` | per-mutant detail with every arm's predictions, grades, causal hops, and receipts |
| GET | `/api/mutation-sites` | 48 AST-validated swap sites |
| POST | `/api/oracle/run` | `{site_id, new_op?}` runs the real oracle in an isolated temp dir |
| POST | `/api/live/predict` | `{site_id, new_op?, arm: "A"\|"D", api_key?}` runs the model and the oracle in parallel, returning grades + receipt |
| POST | `/api/live/backtrace` | `{case_id, api_key?}` reverse localization + patch verification |

Live calls use the server key (limited to 15 per hour per IP) or a caller-supplied `api_key`.
A caller's key is used only for that request and is never logged or stored.

## Safety

The live oracle never executes caller-supplied code. A request names a site id and an operator. The
engine re-parses the file, confirms a single comparison/boolean node sits at the recorded columns,
swaps the operator for another member of the same family (`== != < <= > >=`, `is / is not`,
`in / not in`, `and / or`), re-parses again, and runs the result in a throwaway copy. BACKTRACE
patches are applied only when they differ from the broken line purely by operator tokens.

## Deploy (Render)

`render.yaml` + `Dockerfile`. The image fetches sqlglot at the pinned commit and verifies the corpus
SHA-256 at build time. Set `SUBQ_API_KEY` as a secret and optionally `PRECOG_CORS_ORIGINS`.
