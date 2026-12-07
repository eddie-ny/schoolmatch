#!/usr/bin/env bash
# Start-of-session check for every Claude session (Claude Code or claude.ai). See CLAUDE.md.
# Usage, from anywhere inside the repo:  bash scripts/session-check.sh
# Prints: branches with work not in main or mobile, the newest commits on main and mobile, and the newest SQL step files.
# It changes nothing.
set -u
git fetch -q origin '+refs/heads/*:refs/remotes/origin/*' --depth 100 2>/dev/null || git fetch -q origin 2>/dev/null

echo "== Branches with commits that are NOT in main or mobile"
found=0
for b in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin | grep -v -e '/HEAD$' -e '^origin$'); do
  n=$(git rev-list --count "$b" --not origin/main origin/mobile 2>/dev/null || echo 0)
  if [ "$n" -gt 0 ]; then
    found=1
    echo "-- $b ($n commit(s))"
    git log --format='   %h %ad %s' --date=short "$b" --not origin/main origin/mobile | head -5
  fi
done
[ "$found" = 0 ] && echo "   none"
echo "   Branches named in docs/HANDOFF.md section 6 as parked are known. Anything else: tell the owner before working."

echo
echo "== Newest commits"
echo "-- main";   git log -3 --format='   %h %ad %s' --date=short origin/main
echo "-- mobile"; git log -3 --format='   %h %ad %s' --date=short origin/mobile

echo
echo "== Newest SQL step files (compare with 'SQL applied up to' in docs/HANDOFF.md section 5)"
# New SQL step files go on main only (the copy on mobile stopped at step213).
git ls-tree --name-only origin/main supabase/ | grep -E 'step[0-9]+' | sed 's#supabase/##' | sort -V | tail -3 | sed 's/^/   /'

echo
echo "== Also check with tools (the shell cannot reach these)"
echo "   Expo:     workflow_list for @jambaconsult/jamba. The newest SUCCESS run must be from the tip of origin/mobile."
echo "   Supabase: list_edge_functions; compare versions with docs/HANDOFF.md section 5."
