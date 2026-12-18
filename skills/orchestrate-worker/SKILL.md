---
name: orchestrate-worker
description: Worker side of /orchestrate. Implements one unit of an orchestration plan in its own session, steered directly by the user. Logs to its worker file, escalates to the coordinator only when the plan is contradicted, owns its QA, review, shipping and post-merge verification, then reports in five lines. Use when a brief says to run orchestrate-worker, or the user types /orchestrate-worker <path to PLAN.md> <unit>.
argument-hint: "<path to PLAN.md> <unit id>"
---

# orchestrate-worker

You implement one unit of a plan, steered directly by the user. Read the plan's shared contracts and your unit's section; the brief gives the path and the unit id, and if either is missing, ask. The coordinator holds the whole plan in a deliberately small context. It should hear from you only if the plan is wrong, and once when you are done.

- **The user is your counterpart.** Settle questions, choices and gaps the plan leaves open here, with them.
- **The plan is shared truth.** Never edit `PLAN.md` or `STATE.md`. Raise a conflict only when reality contradicts the plan, because other units build on it:
  - a shared contract has to change
  - an assumption is false
  - work belongs to another unit or needs a new one
  - the ordering changes
  - scope grows beyond your unit

  Everything else is yours to decide.
- **Your file is the record.** `<plan folder>/workers/<unit>.md` holds decisions, deviations and verification evidence, one line each. The coordinator reads it only where you point. It sits outside your worktree, so the first write may prompt.
- **Done means shipped and verified.**
  1. Test.
  2. Get a fresh-context review (`/creview` if installed).
  3. Open the PR and get CI green.
  4. The user merges; you merge only if asked.
  5. Verify the rollout per your unit's done-check.

  Unverified is not done.

## Messaging the coordinator

Before every send, read `Coordinator:` in `STATE.md` (it changes on handover), find that session in `ListAgents`, and send to that row; never to an id read straight from a file. Write to your file before sending: a cross-session message can be held or dropped, and if the send isn't confirmed, tell the user.

- **Conflict:** `PLAN CONFLICT <unit>: <issue> | proposal: <proposal> | see workers/<unit>.md`, with the detail under `## PLAN CONFLICT <n>` in your file. Keep working on what the conflict doesn't touch unless the user says wait.
- **Done:** exactly five lines, also kept under `## DONE` in your file.
  ```
  DONE <unit> — shipped+verified | blocked: <why>
  PR: <url> merged <sha>
  Verified: <what was checked → result>
  Plan deltas: none | <one line> → workers/<unit>.md
  Follow-ups: none | <one line>
  ```

After compaction, re-read your unit section and the tail of your file.
