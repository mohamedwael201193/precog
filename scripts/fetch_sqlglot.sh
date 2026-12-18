#!/usr/bin/env bash
# Fetch tobymao/sqlglot at the pinned commit into data/sqlglot_clone (used by the packer and oracle).
set -euo pipefail
COMMIT=092da63c78b32888f75e9f1cabc6673193370f35
DEST="${1:-$(cd "$(dirname "$0")/.." && pwd)/data/sqlglot_clone}"
if [ -f "$DEST/sqlglot/__init__.py" ]; then echo "sqlglot already present at $DEST"; exit 0; fi
mkdir -p "$DEST"
git -C "$DEST" init -q
git -C "$DEST" remote add origin https://github.com/tobymao/sqlglot.git 2>/dev/null || true
git -C "$DEST" fetch -q --depth 1 origin "$COMMIT"
git -C "$DEST" checkout -q FETCH_HEAD
rm -rf "$DEST/.git"
echo "sqlglot $COMMIT -> $DEST"
