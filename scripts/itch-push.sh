#!/usr/bin/env bash
# scripts/itch-push.sh -- bundle a WOTAN game for itch.io and push it with butler (itch.io's own upload tool).
#   ITCH_USER=<itch account> BUTLER_API_KEY=<key> scripts/itch-push.sh <game|all> [--dry-run]
#   games: shankpit-460 brawlpit bedrockracers redgarden d2 gfd hamr
# The itch project for each game must already exist (itch.io dashboard: Create new project, kind "HTML", "This file will be
# played in the browser" on the upload) -- a human step, once per game; its URL slug defaults to the game name, override with
# ITCH_PROJECT_<GAME> (dashes to underscores, upper case, e.g. ITCH_PROJECT_SHANKPIT_460=shankpit460). The channel is "html5",
# which itch.io treats as the browser build. --dry-run builds the bundles and prints the butler commands without running them.
set -euo pipefail
cd "$(dirname "$0")/.."
GAMES="shankpit-460 brawlpit bedrockracers redgarden d2 gfd hamr"
which="${1:-}"; dry="${2:-}"
[ -n "$which" ] || { echo "usage: $0 <game|all> [--dry-run]   games: $GAMES" >&2; exit 2; }
[ "$which" = all ] && list="$GAMES" || list="$which"
OUT="${ITCH_OUT:-build/itch}"
if [ "$dry" != --dry-run ]; then
  [ -n "${ITCH_USER:-}" ] || { echo "set ITCH_USER (the itch.io account the projects belong to)" >&2; exit 2; }
  [ -n "${BUTLER_API_KEY:-}" ] || { echo "set BUTLER_API_KEY (itch.io: Settings -> API keys)" >&2; exit 2; }
  command -v butler >/dev/null || { echo "butler is not installed: https://itch.io/docs/butler/installing.html" >&2; exit 2; }
fi
version="$(git rev-parse --short HEAD)"
for g in $list; do
  node scripts/itch-bundle.mjs "$g" "$OUT"
  var="ITCH_PROJECT_$(echo "$g" | tr 'a-z-' 'A-Z_')"
  project="${!var:-$g}"
  cmd=(butler push "$OUT/$g" "${ITCH_USER:-<itch-user>}/$project:html5" --userversion "$version")
  if [ "$dry" = --dry-run ]; then echo "would run: ${cmd[*]}"; else "${cmd[@]}"; fi
done
