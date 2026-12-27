#!/bin/bash
# UPSTREAM_PROXY=http://user:password@host:port run-pages.sh PATH_TO_BLOOD_BROWSER OUT_DIR [NAME_PART]
set -euo pipefail
here=$(dirname "$(readlink -f "$0")")
port=${RELAY_PORT:-18093}
mkdir -p "$2"
export RELAY_BYTES=${RELAY_BYTES:-$(readlink -f "$2")/bytes.txt}
node "$here/relay.mjs" "$port" & relay=$!
trap 'kill $relay 2>/dev/null || true' EXIT
sleep 1
unset UPSTREAM_PROXY
export CHECK_PROXY=http://127.0.0.1:$port
node "$here/pages.mjs" "$@"
kill $relay; wait $relay 2>/dev/null || true
echo "proxy bytes so far: $(cat "$RELAY_BYTES")"
