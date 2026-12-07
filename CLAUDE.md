# Instructions for Claude (Claude Code and claude.ai)

## Start of every session
1. Run `bash scripts/session-check.sh` (on branch `mobile`: `git fetch origin main && git show origin/main:scripts/session-check.sh | bash`).
   - If it lists a branch with work that is not in `main` or `mobile`, and `docs/HANDOFF.md` section 6 does not name it as parked, tell the owner before you start.
   - Also run the two tool checks it prints (Expo `workflow_list`, Supabase `list_edge_functions`).
2. Read `docs/HANDOFF.md` on branch `main` (on `mobile`: `git show origin/main:docs/HANDOFF.md`). It is the ONE handoff for the website, the database and the mobile app. The claude.ai project doc only points here.
3. Follow its section 3 "Working rules" (SQL and edge function deploys need the owner's approval, no em dashes, official data only, no prices in the app).

## While working
- Website work goes to `main` (Vercel deploys it in 1 to 2 minutes). App work goes to `mobile`.
- The app preview publishes BY ITSELF on every push to `mobile`, for Android and iOS (`mobile/.eas/workflows/preview-update.yml`). Never start it by hand (`workflow_run`, `eas workflow:run`) from another branch or commit: phones would show work that is not in `mobile`, and it is lost at the next push. To republish without a code change, push an empty commit to `mobile`.
- `git add` new files; `git commit -a` skips them.

## End of every session
- Merge your work into `main` (website, database, docs) or `mobile` (app). If something must stay on a side branch, write its name and the reason in `docs/HANDOFF.md` section 6. No silent side branches.
- Update `docs/HANDOFF.md` on `main` in the same push: keep "Current state" and "Open work" true and add a dated line under "Log". Do not start another handoff file or copy it elsewhere.
- Never delete a branch without the owner's yes.

No secrets in this repo (it is public).
