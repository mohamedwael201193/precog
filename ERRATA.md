# Errata

**Post-deadline Savant 1.5 addendum.** Written 2026-12-29 UTC (2026-12-30 in UTC+2), after the Contextmaxxing deadline of 2026-12-19 07:59 UTC.

The submitted entry is commit [`14a2b6d`](https://github.com/mohamedwael201193/precog/tree/14a2b6df172da146223d13ec70604260c54a90e4) and is unchanged. This file corrects how its results were described. Every frozen result file under `data/` is byte-identical to that commit, and `python3 -m precog verify` still checks them. Corrected figures are recomputed by [`scripts/sync_docs.py`](scripts/sync_docs.py) into [`data/addendum/errata_stats.json`](data/addendum/errata_stats.json).

The live site and the original X post still carry the earlier wording. The corrections below apply to them too.

## 1. Cost of the 3.005M run

**Was:** "Prefix caching makes 3.005M context faster and cheaper than retrieval."

**Correction:** the cost claim was false. Full context cost $0.3779 in total against $0.0664 for retrieval (5.69x). The two warm calls cost $0.0348 and $0.0339, against $0.0235 and $0.0225 for retrieval on the same cases. Source: [`ecosystem_3m.json`](data/bench/ecosystem_3m.json).

## 2. Latency of the 3.005M run

**Was:** "Warm calls ... average 23.2% faster (179.4 s vs 233.5 s)."

**Correction:** 179.4 s and 233.5 s are means over all three calls. The two warm calls averaged 117.6 s against 240.6 s. The cold call was slower: 302.8 s against 219.2 s.

## 3. `PREREG.md` was not a pre-registration

**Was:** [`data/bench/PREREG.md`](data/bench/PREREG.md) is titled "Pre-Registered Case Selection Protocol", says its rules were applied "before any model predictions were inspected", and dates the second selection pass (M09–M13) to `2026-12-18T23:58Z`.

**Correction:** the "pre-registered" description is withdrawn. The file is a retrospective description of case selection. Its original text is kept unchanged below a notice.

| Time (UTC) | Event | Evidence |
| :--- | :--- | :--- |
| 2026-12-18 20:12:16 | Freeze time recorded for the first 8 mutants (M01–M08) | [`freeze_meta.json`](data/gate/freeze_meta.json); committed at 20:59 in `fe98f5a`. Their receipts carry no timestamps |
| 2026-12-18T22:00:01Z | First model calls on the added cases (A_M09, A_M10, A_M11) | [`receipts.json`](data/bench/receipts.json) |
| 2026-12-19 00:11:01 | Last timestamped receipt in that file | same |
| 2026-12-19 01:32:03 | `PREREG.md`, the selection rules in `precog/bench.py`, the cases and the receipts are committed together | [`5dfa918`](https://github.com/mohamedwael201193/precog/blob/5dfa918/data/bench/PREREG.md) |
| 2026-12-19 03:42:35 | `PREREG.md` is rewritten and the `23:58Z` date is added | [`9f532db`](https://github.com/mohamedwael201193/precog/commit/9f532db) |

- The first committed table did not describe the cases that were run. Only M09 matches. For example, M01 was listed as `limit_sql` at `generator.py:2156`, while the case actually run was `lastday_sql` at `generator.py:5812`. The other 18 rows differ from the final table.
- The underlying data did not change. `cases_private.json`, the predictions and the receipts committed in `5dfa918` are the same files used today, and both versions of `PREREG.md` cite the same hash for `cases_private.json`. The rewrite brought the table in line with that data.
- The stated selection time, `23:58Z`, is about two hours after the runs began. A local time (UTC+2) written with a `Z` suffix would explain the gap, but git history cannot confirm that.
- Git history therefore does not show that the selection rules or the added cases were fixed before the runs. The 8-mutant gate was expanded after it missed its own F1 threshold (`gate_checks` in [`benchmark.json`](data/benchmark.json)).

## 4. Statistical significance

**Was:** p = 1.943e-05 presented as the headline significance.

**Correction:** that is an exact McNemar test per DEEP flip. Flips from one case are correlated, and M02 and M12 supply 16 of the 23 DEEP flips that only full context caught against retrieval. Counted per case (exact two-sided sign test on per-case F1):

- vs 128K retrieval: 6W/1L/12T, p = 0.125. Not significant at 0.05.
- vs agentic grep (13 mutants): 5W/1L/7T, p = 0.219. Not significant at 0.05.
- vs no repository: 10W/0L/9T, p = 0.00195.

<!-- sync:case_stats -->
| Full context (Arm A) vs | Cases | Wins / losses / ties | Exact two-sided sign test |
| :--- | :--- | :---: | :---: |
| 128K retrieval (Arm D) | All 19 cases | 6W/1L/12T | p = 0.125 |
| Agentic grep (Arm E) | 13 mutants | 5W/1L/7T | p = 0.219 |
| No repository (Blind) | All 19 cases | 10W/0L/9T | p = 0.00195 |
| 128K retrieval (Arm D) | 13 mutants | 5W/1L/7T | p = 0.219 |
| 128K retrieval (Arm D) | 6 historical reverts | 1W/0L/5T | p = 1.000 |
| No repository (Blind) | 6 historical reverts | 1W/0L/5T | p = 1.000 |

One observation per case, comparing per-case F1. The lead over retrieval is not significant at the 0.05 level. The earlier headline p = 1.943e-05 (vs Arm D on DEEP flips; also 1.943e-05 vs Arm E on DEEP flips, 4.629e-07 vs Arm E on all flips, 1.537e-08 vs Blind on DEEP flips) is a per-flip McNemar test. It treats flips from the same case as independent, so it overstates the evidence: M02 and M12 supply 16 of the 23 DEEP flips that only Arm A caught against Arm D. Source: [`data/addendum/errata_stats.json`](data/addendum/errata_stats.json).
<!-- /sync -->

The frozen `benchmark.json` also reports a case-level Wilcoxon approximation (p ≈ 0.063) and a bootstrap interval for the mean per-case F1 gain over retrieval (+1.77 to +30.53 points). These were not adjusted for multiple comparisons.

## 5. Historical reverts

**Was:** 6 historical bug reverts pooled with 13 synthetic mutants.

**Correction:** on the reverts, full context caught 39/40 flips, the no-repository arm 38/40 and retrieval 36/40. Nearly all of the advantage comes from synthetic mutants.

<!-- sync:groups -->
| Group | Cases | Flips (DEEP) | Arm A caught | Arm D caught | Blind caught |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Synthetic mutants | 13 | 90 (75) | 80/90 (0 FP) | 58/90 (0 FP) | 45/90 (46 FP) |
| Historical reverts | 6 | 40 (2) | 39/40 (0 FP) | 36/40 (0 FP) | 38/40 (0 FP) |
<!-- /sync -->

## 6. DEEP selection favors full context

A flip counts as DEEP only if, among other conditions, BM25 ranks the mutated file below position 10. Added mutants needed at least 60% DEEP flips. Selecting cases where lexical retrieval ranks poorly favors full context over a retrieval baseline.

## 7. The 3.005M run is a demonstration

**Was:** "3 real upstream sqlglot diffs" in `scripts/ecosystem_bench.py`, and "benchmark" in the README.

**Correction:** these are three curated, hand-written mutations. Both arms received the list of 69 candidate tests, 190 `sqlmesh/tests` files were in the full prompt, and the retrieval query included the test names. There was no no-repository arm. Running the 69 tests directly took 1.918 s.

## 8. Upstream pull requests

**Was:** "4/4 (100%)" and "Zero prior exposure".

**Correction:** this is a yes/no flag for whether behavior changed. Always answering yes scores 3/4. Citations verified: 10/20 strict, 13/20 when paths relative to `sqlglot/` are accepted. "Post-cutoff" means opened or updated after the pinned commit; it does not establish that the model had not seen the material. On #9667, six of the eleven findings (R5–R10) describe the binary LPAD/RPAD rewrite that the PR itself makes. Individual findings were not executed.

## 9. The "128K Wall" chart

**Was:** F1 values from different benchmarks drawn as one rising progression.

**Correction:** those values are not comparable across benchmarks. Charts now compare arms only within the same set of cases.

## 10. Dialect count

**Was:** "31 SQL dialects (+ base)".

**Correction:** the oracle draws on 32 test modules under `tests/dialects`, including the base `dialect` module and `pipe_syntax`, which is not a dialect. Other dialects appear only as parameters inside those tests: `bigquery` (596 passing behaviors), `spark2` (162) and `dax` (1).

## 11. Coverage baseline

The "Coverage" baseline predicts that every candidate changes. Its recall is 1.0 by construction, so recall and precision are now shown beside F1.

<!-- sync:arms -->
| Arm | 19 cases: F1 | Recall | Precision | 13 mutants: F1 | Recall | Precision |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Arm A | 0.9558 | 0.9154 | 1.0000 | 0.9412 | 0.8889 | 1.0000 |
| Arm D | 0.8393 | 0.7231 | 1.0000 | 0.7838 | 0.6444 | 1.0000 |
| Arm E | n/a | n/a | n/a | 0.7361 | 0.5889 | 0.9815 |
| Blind | 0.6409 | 0.6385 | 0.6434 | 0.4972 | 0.5000 | 0.4945 |
| All-positive control | 0.4437 | 1.0000 | 0.2851 | 0.4478 | 1.0000 | 0.2885 |
<!-- /sync -->

## 12. Known limits of `precog check` (not fixed in this addendum)

- A citation is accepted when the symbol occurs anywhere in the cited file, even far from the cited line, and only the pre-change tree is searched.
- Generated tests are `pytest.xfail` placeholders, not runnable checks.
- With `fail-on-high` (the default), the GitHub Action can fail on a predicted finding that was never executed.

## 13. Tagline

"Compile nothing. Predict everything." is retired. Predictions were made over fixed candidate lists, and executing the existing tests is faster and free for both suites used here.

## 14. Demo video

The 65.87 s demo video was attached to the [original entry post](https://x.com/Mowael777/status/2134190023666757744) on 2026-12-19 at 07:32 UTC but was not linked from the README. It is now linked.
