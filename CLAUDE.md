# CLAUDE.md

Read `HACKATHON.md`, `PRODUCT.md`, `DESIGN.md`, `TDD.md` and `BUILD.md` (in that order) before any work. They are the source of truth. Follow `BUILD.md Part B` (development protocol) exactly.

Short version of the rules:

- One feature at a time, in the order of `BUILD.md Part A`. Explain → build only that feature → run checks → give a hands-on test guide (with phone steps) → **stop until Benjamin says "approved"** → update `BUILD.md Part E` → commit → push → verify the push.
- Check `TDD.md` before technical decisions. If the build must differ from a doc, say so first, then update that doc in the same commit.
- Never invent requirements, addresses, prices or test results. If the docs don't say it, ask.
- Benjamin is a beginner on Windows/PowerShell: explain every command in plain language and give PowerShell commands.
- Never commit secrets (`.env`, `keys/`, keypair files). Check staged files before every push.
- Ask before anything destructive, any force-push, or spending real SOL/USDC.
- Bugs: follow `BUILD.md Part C` and reply with its fix report.
- Git: work happens on the session's `claude/...` branch and is merged to `main` later. Never push to `main` without permission.
- One README only; no new doc files unless asked.
