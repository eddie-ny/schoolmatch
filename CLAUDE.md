# Instructions for Claude (Claude Code and claude.ai)

1. Before any work, read `docs/HANDOFF.md` on branch `main`. It is the one current handoff for the web site, the database and the mobile app.
   - On branch `mobile` (or a worktree of it), read it with: `git fetch origin main && git show origin/main:docs/HANDOFF.md`
2. Follow its section 3 "Working rules" (SQL approval, edge function deploy approval, no em dashes, official data only, no prices in the app).
3. When you change, find or decide something, update `docs/HANDOFF.md` on `main` in the same push: keep "Current state" and "Open work" true, and add a dated line under "Log". Do not start a separate handoff file.
4. The claude.ai project "School Match" keeps a copy at `claude/handoff-2026-11-03.md`. A claude.ai session that edits this file also writes the same text there. A Claude Code session cannot reach it: just keep this file current, and the next claude.ai session copies it.
5. No secrets in this repo (it is public).
