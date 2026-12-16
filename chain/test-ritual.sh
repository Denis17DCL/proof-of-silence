#!/bin/bash
set -eu
export TEST_PORT=18748
node_modules/@foundry-rs/anvil-linux-amd64/bin/anvil --chain-id 11155111 --port "$TEST_PORT" --silent &
pid=$!
trap 'kill "$pid" || true' EXIT
sleep 1
kill -0 "$pid"
node test-ritual.js "$1"
