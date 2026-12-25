#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "1. Checking bash syntax..."
bash -n "$SCRIPT_DIR/sandbox.sh"

echo "2. Running non-interactive sandbox smoke test..."
"$SCRIPT_DIR/sandbox.sh" --non-interactive

echo "All CLI sandbox checks passed!"
