# Honest Failure Autopsy — M13 & M10

Grounded strictly in frozen benchmark receipts from `data/bench/` and completed 13/13 Arm E runs in `arm_e_complete.json`.

## M13 — `sqlglot/expressions/temporal.py:186` (`__init__`)

- **Candidates:** 24 (9 flips, 8 DEEP flips)
- **Arm A receipt:** `req=req_proxy_mxtjiw2k_kvnp1p`, prompt=866353, cached=866304, latency=20.054s, cost=$0.009335
- **BACKTRACE verdict:** Arm A `APPLIED` (exact line 186, 18,069/18,069 behaviors restored, 0 remaining flips, `req=req_proxy_mxtnwt6z_6lyr6m`, 166.428s, 99.88% cached); Arm D `REJECTED_NON_OPERATOR_OR_NO_MATCH` (`line_delta=6`, `req=req_proxy_mxto0hph_jzj6jy`, 198.205s)

```diff
--- a/sqlglot/expressions/temporal.py
+++ b/sqlglot/expressions/temporal.py
@@ -183,7 +183,7 @@
 
         unit = args.get("unit")
         if isinstance(unit, TimeUnit.VAR_LIKE) and not (
-            isinstance(unit, Column) and len(unit.parts) != 1
+            isinstance(unit, Column) and len(unit.parts) == 1
         ):
             unit_name = unit.name.upper()
             if unabbreviate and unit_name in TimeUnit.UNABBREVIATED_UNIT_NAME:
```

| Arm | TP | FP | FN | TN | Precision | Recall | F1 | Exact |
|-----|----|----|----|----|-----------|--------|----|-------|
| A (Whole-Repo) | 0 | 0 | 9 | 15 | 0.0000 | 0.0000 | 0.0000 | 0/9 |
| D (Diff+Fn) | 2 | 0 | 7 | 15 | 1.0000 | 0.2222 | 0.3636 | 2/9 |
| E (Agentic Grep) | 2 | 0 | 7 | 15 | 1.0000 | 0.2222 | 0.3636 | 2/9 |
| Blind | 0 | 0 | 9 | 15 | 0.0000 | 0.0000 | 0.0000 | 0/9 |

### Arm A False Negatives (9)
- `C01` (deep=True, `presto→exasol`): `SELECT LAST_DAY_OF_MONTH(CAST('2008-11-25' AS DATE))` — current `SELECT CAST(ADD_DAYS(ADD_MONTHS(DATE_TRUNC('MONTH', DATE '2008-11-25'), 1), -1) AS DATE)` → true `SELECT CAST(ADD_DAYS(ADD_MONTHS(DATE_TRUNC("month", DATE '2008-11-25'), 1), -1) AS DATE)`
- `C02` (deep=True, `bigquery→teradata`): `DATE_TRUNC(CAST('2024-05-15' AS DATE), WEEK)` — current `TRUNC(CAST('2024-05-15' AS DATE), 'DAY')` → true `TRUNC(CAST('2024-05-15' AS DATE), WEEK)`
- `C03` (deep=True, `tsql→postgres`): `EOMONTH(GETDATE())` — current `CAST(DATE_TRUNC('MONTH', CAST(CURRENT_TIMESTAMP AS DATE)) + INTERVAL '1 MONTH' - INTERVAL '1 DAY' AS DATE)` → true `CAST(DATE_TRUNC(month, CAST(CURRENT_TIMESTAMP AS DATE)) + INTERVAL '1 MONTH' - INTERVAL '1 DAY' AS DATE)`
- `C07` (deep=True, `bigquery→teradata`): `DATE_TRUNC(CAST('2024-05-15' AS DATE), QUARTER)` — current `TRUNC(CAST('2024-05-15' AS DATE), 'Q')` → true `TRUNC(CAST('2024-05-15' AS DATE), QUARTER)`
- `C08` (deep=True, `spark→exasol`): `SELECT LAST_DAY(CAST('2008-11-25' AS DATE))` — current `SELECT CAST(ADD_DAYS(ADD_MONTHS(DATE_TRUNC('MONTH', DATE '2008-11-25'), 1), -1) AS DATE)` → true `SELECT CAST(ADD_DAYS(ADD_MONTHS(DATE_TRUNC("month", DATE '2008-11-25'), 1), -1) AS DATE)`
- `C15` (deep=True, `bigquery→teradata`): `DATE_TRUNC(CAST('2024-05-15' AS DATE), DAY)` — current `TRUNC(CAST('2024-05-15' AS DATE), 'DD')` → true `TRUNC(CAST('2024-05-15' AS DATE), DAY)`
- `C19` (deep=False, `snowflake→exasol`): `SELECT LAST_DAY(CAST('2008-11-25' AS DATE), MONTH)` — current `SELECT CAST(ADD_DAYS(ADD_MONTHS(DATE_TRUNC('MONTH', DATE '2008-11-25'), 1), -1) AS DATE)` → true `SELECT CAST(ADD_DAYS(ADD_MONTHS(DATE_TRUNC("month", DATE '2008-11-25'), 1), -1) AS DATE)`
- `C20` (deep=True, `tsql→postgres`): `EOMONTH(GETDATE(), -1)` — current `CAST(DATE_TRUNC('MONTH', CAST(CURRENT_TIMESTAMP AS DATE) + INTERVAL '-1 MONTH') + INTERVAL '1 MONTH' - INTERVAL '1 DAY' AS DATE)` → true `CAST(DATE_TRUNC(month, CAST(CURRENT_TIMESTAMP AS DATE) + INTERVAL '-1 MONTH') + INTERVAL '1 MONTH' - INTERVAL '1 DAY' AS DATE)`
- `C24` (deep=True, `databricks→exasol`): `SELECT LAST_DAY('2008-11-25')` — current `SELECT CAST(ADD_DAYS(ADD_MONTHS(DATE_TRUNC('MONTH', DATE '2008-11-25'), 1), -1) AS DATE)` → true `SELECT CAST(ADD_DAYS(ADD_MONTHS(DATE_TRUNC("month", DATE '2008-11-25'), 1), -1) AS DATE)`

### Arm A False Positives (0)
- None.

### Arm A Detected Flips With Inexact Output (0)
- None.

## M10 — `sqlglot/parser.py:5306` (`_parse_table_hints`)

- **Candidates:** 24 (10 flips, 7 DEEP flips)
- **Arm A receipt:** `req=req_proxy_mxtj7cfl_uf2zd1`, prompt=866011, cached=81792, latency=124.786s, cost=$0.082302
- **BACKTRACE verdict:** Arm A `NO_PREDICTION` (attempts 1–3 hit `finish_reason=length` at 32,000 reasoning tokens; attempt 4 `TimeoutError` after 2579.557s, `req=req_proxy_mxto2e6w_x25zje`); Arm D `REJECTED_NON_OPERATOR_OR_NO_MATCH` (`sqlglot/expressions/core.py:1324`, `req=req_proxy_mxtnlp0k_jlfxna`, 215.777s)

```diff
--- a/sqlglot/parser.py
+++ b/sqlglot/parser.py
@@ -5303,7 +5303,7 @@
                 self.expression(
                     exp.WithTableHint(
                         expressions=self._parse_csv(
-                            lambda: self._parse_function() or self._parse_var(any_token=True)
+                            lambda: self._parse_function() and self._parse_var(any_token=True)
                         )
                     )
                 )
```

| Arm | TP | FP | FN | TN | Precision | Recall | F1 | Exact |
|-----|----|----|----|----|-----------|--------|----|-------|
| A (Whole-Repo) | 10 | 0 | 0 | 14 | 1.0000 | 1.0000 | 1.0000 | 0/10 |
| D (Diff+Fn) | 10 | 0 | 0 | 14 | 1.0000 | 1.0000 | 1.0000 | 0/10 |
| E (Agentic Grep) | 10 | 0 | 0 | 14 | 1.0000 | 1.0000 | 1.0000 | 0/10 |
| Blind | 10 | 0 | 0 | 14 | 1.0000 | 1.0000 | 1.0000 | 0/10 |

### Arm A False Negatives (0)
- None.

### Arm A False Positives (0)
- None.

### Arm A Detected Flips With Inexact Output (10)
- `C02` (`tsql→tsql`): `MERGE INTO mytable WITH (HOLDLOCK) AS T USING mytable_merge AS S ON (T.user_id = S.user_id) WHEN NOT MATCHED THEN INSERT (c1, c2) VALUES (S.c1, S.c2)` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 33.
  MERGE `
- `C03` (`tsql→`): `SELECT x FROM a WITH (NOLOCK)` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 28.
  SELECT`
- `C05` (`tsql→tsql`): `SELECT x FROM start WITH (NOLOCK)` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 32.
  SELECT`
- `C07` (`tsql→tsql`): `SELECT * FROM t AS start WITH (NOLOCK)` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 37.
  SELECT`
- `C09` (`tsql→spark`): `SELECT x FROM a WITH (NOLOCK)` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 28.
  SELECT`
- `C10` (`tsql→tsql`): `DELETE FROM start WITH (ROWLOCK)` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 31.
  DELETE`
- `C11` (`tsql→tsql`): `SELECT * FROM t WITH (TABLOCK, INDEX(myindex))` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 29.
  SELECT`
- `C12` (`tsql→tsql`): `UPDATE start WITH (ROWLOCK) SET a = 1` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 26.
  UPDATE`
- `C14` (`tsql→tsql`): `SELECT x FROM a WITH (NOLOCK)` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 28.
  SELECT`
- `C22` (`tsql→tsql`): `SELECT * FROM t WITH (NOWAIT)` — predicted `EXCEPTION: ParseError` vs true `EXCEPTION: ParseError: Required keyword: 'expressions' missing for <class 'sqlglot.expressions.query.WithTableHint'>. Line 1, Col: 28.
  SELECT`
