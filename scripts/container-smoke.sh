#!/bin/sh
set -eu
image=$(docker build -q .)
container=$(docker run -d --rm -p 127.0.0.1::3000 "$image")
trap 'docker stop "$container" >/dev/null' EXIT
address=$(docker port "$container" 3000/tcp)
node scripts/smoke.mjs "http://$address" || { docker logs "$container"; exit 1; }
