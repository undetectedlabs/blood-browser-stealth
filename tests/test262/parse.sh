#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
mkdir -p out/jsparse
timeout 180 blood build parsecheck.main -o out/jsparse/parse
exec python3 tests/test262/parse.py "$@"
