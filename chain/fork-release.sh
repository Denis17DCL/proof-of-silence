#!/bin/bash
set -eu
node_modules/@foundry-rs/anvil-linux-amd64/bin/anvil --fork-url "$1" --port "${FORK_PORT:-18632}" --silent &
pid=$!
trap 'kill "$pid" || true' EXIT
sleep 5
kill -0 "$pid"
node fork-release.js
