#!/usr/bin/env bash
# Copies the shared proxy code next to the Supabase edge function, so the function directory is
# self-contained (the Supabase bundler only reliably includes files inside supabase/functions/).
# The copies are generated (git-ignored); run this before checking, testing or deploying the function.
set -euo pipefail
cd "$(dirname "$0")/.."
dest=supabase/functions/generate
rm -rf "$dest/server" "$dest/src"
mkdir -p "$dest/server" "$dest/src/js/ai"
cp server/handler.ts "$dest/server/"
cp src/js/data.js "$dest/src/js/"
cp src/js/ai/*.js "$dest/src/js/ai/"
echo "prepared $dest"
