#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT

pnpm pack --pack-destination "$out" >/dev/null
tarball=$(ls "$out"/*.tgz)
tar -tzf "$tarball" | sed 's#^package/##' | sort >"$out/packed.txt"

jq -r '[.exports | .. | strings] | unique[] | ltrimstr("./")' package.json >"$out/targets.txt"

missing=$(comm -23 <(sort "$out/targets.txt") "$out/packed.txt")
if [[ -n "$missing" ]]; then
  echo "exports targets missing from $(basename "$tarball"):" >&2
  echo "$missing" | sed 's#^#  #' >&2
  exit 1
fi
echo "all $(wc -l <"$out/targets.txt" | tr -d ' ') exports targets are in the tarball"
