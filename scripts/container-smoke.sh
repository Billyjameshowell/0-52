#!/bin/sh
set -eu
image_file=$(mktemp)
container=""
cleanup() {
  rm -f "$image_file"
  if [ -n "$container" ]; then docker stop "$container" >/dev/null; fi
}
trap cleanup EXIT
docker build --iidfile "$image_file" .
container=$(docker run -d --rm -p 127.0.0.1::3000 "$(cat "$image_file")")
address=$(docker port "$container" 3000/tcp)
node scripts/smoke.mjs "http://$address" || { docker logs "$container"; exit 1; }
