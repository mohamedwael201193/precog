"""PRECOG: predict which compiler behaviors a one-line change will flip, before running a single test.

The engine packs the full `tobymao/sqlglot` compiler (186 files, ~866K tokens) into one cached
long-context prompt, asks SubQ Savant 1.4 to execute the change in its head, and grades every
prediction against a deterministic oracle of 18,069 real SQL-transpilation behaviors.
"""

__version__ = "0.1.0"
