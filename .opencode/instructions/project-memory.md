# Project memory (Engram MCP)

Project: `test-project` (pinned by `.engram/config.json`). Engram MCP (`engram`,
core tools) is enabled for this workspace. Memory is a pointer, not source of
truth — cross-check against repo files, specs and recent git commits before
acting or stating status.

## Recall (lazy, 3 steps)

1. `mem_context` with `project: "test-project"` and `compact: true` for a brief
   recent snapshot, or `mem_search` with short keywords, explicit `project`, and
   a small `limit` (e.g. 5).
2. `mem_timeline` on a matching observation ID when order/supersession matters.
3. `mem_get_observation` only for the 1–2 IDs actually needed.

Never mix projects; always pass `project: "test-project"`.

## Save / update (confirmed knowledge only)

Save after architecture decisions, bug fixes with root cause, new patterns or
conventions, config changes, or important discoveries — proactively, without
waiting to be asked. Prefer `mem_save` with a stable `topic_key`
(e.g. `decision/auth-model`, `arch/sim-engine`) or `mem_update` to evolve an
existing record instead of duplicating. Content format: **What**, **Why**,
**Where**, **Learned**. Never store secrets, tokens, credentials, PII, or raw
chat logs.
