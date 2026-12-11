#!/bin/zsh
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
python3 scripts/build_private_reader.py
open "$ROOT/.research-cache/facsimiles/reading-room.html"
