#!/bin/sh
set -eu
command -v bun >/dev/null || { echo "This repro needs Bun, which Exact uses: https://bun.sh" >&2; exit 2; }
cd "$(dirname "$0")"
exec bun repro.mjs "$@"
