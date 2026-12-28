#!/bin/sh
# Bakes the map again after a change to src/giga/states/*.js, leaving the rest of the
# country as it is. The first run is slower: it works the rest of the country out.
#   sh tools/states.sh
set -e
cd "$(dirname "$0")/.." && export GIGA_KEEP="${GIGA_KEEP:-/tmp/giga-base.v8}"
node tools/giga.mjs | tail -2 && node tools/giga-links.mjs | tail -1 && node tools/giga-exits.mjs | tail -1 && node tools/giga-decks.mjs | tail -1 && node tools/giga-names.mjs
