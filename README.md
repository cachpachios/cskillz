# cskillz

My personal agent skills.

```bash
npx skills add cachpachios/cskillz
```

| Skill                                            | What it does                                                                                                                        |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| [review-copilot](skills/review-copilot/SKILL.md) | Grill-me for reviewing a PR. Walks the reviewer through the change's design decisions and ends with verified findings. Never posts. |
| [ship-review](skills/ship-review/SKILL.md)       | Turns review findings into a posted GitHub PR review, written in a short, question-led voice.                                       |
| [creview](skills/creview/SKILL.md)               | Reviews the branch (quality and bugs), fixes what removes a bug or shrinks the code, asks about the rest. Repeated runs converge.   |
| [security-swarm](skills/security-swarm/SKILL.md) | Security audit by swarm: architecture maps, a hunter per component × angle, a skeptic per finding, a report grouped by root cause.  |
| [orchestrate](skills/orchestrate/SKILL.md)       | Coordinator for implementing a plan across Claude desktop sessions: work units in `.orchestration/<slug>/`, one detached worker per unit, terse reports, plan-conflict escalations. |
| [orchestrate-worker](skills/orchestrate-worker/SKILL.md) | Worker side: one unit, steered by you, own QA and post-merge verification, escalates only plan conflicts, reports in five lines. |

They pair up: `/review-copilot` to form an opinion, then `/ship-review` to post it. `review-copilot` runs `creview`'s lenses for its micro pass, so install both.

These are opinionated. `ship-review` §2 hardcodes my review voice, so fork and edit it to make it yours.

`/orchestrate` starts workers that run `/orchestrate-worker`, so install both. Workers log to `.orchestration/<slug>/workers/`, outside their worktree. That prompts once per session. Allowing `Edit(//Users/<you>/**/.orchestration/**)` in `~/.claude/settings.json` should skip it (untested).
