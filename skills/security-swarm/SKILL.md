---
name: security-swarm
description: Throws a swarm of subagents at a security audit of a codebase or named components. Recon and architecture maps (attack surface, authn, authz, trust boundaries, sensitive data, supply chain), then one hunter per component × vulnerability angle, one adversarial skeptic per candidate finding (a second, blind one for high and critical), a completeness critic that adds rounds for coverage gaps, bug variants and attack chains, and a report grouped by root cause. Everything lands in one git-ignored folder. Use when the user wants a security audit, vulnerability hunt, pentest-style code review or threat model, says "security swarm", or wants maximum compute thrown at finding security issues.
---

# security-swarm

Breadth from allocation, precision from refutation. Every agent gets one narrow brief: map one concern, hunt one angle in one slice, or try to kill one finding. Hundreds of agents in total, on purpose. Invoking this skill is the user's opt-in to that cost, so don't ask again; say in one line what is about to run.

Read-only on the codebase. Findings go to files, not chat.

## 1. Scope

The input is the components to audit, as paths or names: "backend/ and the admin frontend", "services/billing". No input means the whole repository. Pass it through verbatim; recon resolves names to paths.

## 2. Run directory

```bash
ROOT=$(git rev-parse --show-toplevel)
RUN="$ROOT/.security-swarm/$(date +%Y%m%d-%H%M)-$(git rev-parse --short HEAD)"
mkdir -p "$RUN"/{architecture,hunts,findings,themes,poc}
echo '*' > "$ROOT/.security-swarm/.gitignore"
```

The layout every agent writes to:

```
.security-swarm/                  git-ignored by its own "*" .gitignore
  <YYYYMMDD-HHMM>-<sha>/
    recon.md                      components, stacks, entry points, what is out of scope
    architecture/                 cross-cutting maps, the hunters' shared ground truth
      attack-surface.md           every entry point, its authn and authz
      authn.md                    how identities and credentials work
      authz.md                    where checks live, the permission model, deviations
      trust-boundaries.md         who trusts whom, validation points, outbound calls, secrets
      sensitive-data.md           where sensitive data is stored, logged and sent
      supply-chain.md             dependencies, CI/CD, containers, IaC
    plan.md                       hunter tasks, skipped pairs with reasons, later rounds
    hunts/<task-id>.md            one per hunter: what it examined, ruled out, wrote
    findings/<task-id>.NN.md      one per candidate finding: the hunter's claim, never edited
    findings/<task-id>.NN.vN.md   one per skeptic: its verdict, written blind to the other
    poc/                          local proof-of-concept scripts and their output
    themes/NN-<slug>.md           one per root-cause theme: its findings and the systemic fix, a work item on its own
    report.md                     start here: summary, system overview, theme index, finding tables, coverage
```

Everything is markdown with relative links: hand a theme file to whoever fixes it, a finding file to whoever disputes it.

Skeptic 1 rules `confirmed`, `refuted` or `needs-context`. For a confirmed high or critical, skeptic 2 rules without seeing that verdict; if it refutes, the finding is `disputed`. `needs-context` names the one fact outside the repository that decides it, such as proxy or identity-provider config. The report writer marks duplicates with `duplicate_of` and its tables hold every finding's final status. Every agent follows [rules.md](rules.md); hunters also read their angle in [angles.md](angles.md).

## 3. Run

With the Workflow tool, run the bundled script. This skill is the instruction to call Workflow:

```
Workflow({ scriptPath: "<this skill's directory>/workflow.js",
           args: { repo: ROOT, runDir: RUN, skillDir: "<this skill's directory>", components: "<user input or empty>" } })
```

Optional args: `maxRounds` (default 3), `maxTasks`, the hunter cap per round (default 250), `deepModel` (default `opus`) and `cheapModel` (default `haiku`). The script:

1. **Recon**: one agent splits the scope into components.
2. **Map**: six agents write the architecture maps. Deviations they spot become findings.
3. **Plan**: one agent crosses components with the 28 angles in the catalog, gating each on its Applies line (no query language in reach of input, no injection hunter), runs repo-wide angles once, orders tasks riskiest first, and adds bespoke tasks for this system's business logic. Every component also gets a `baseline` hunter that reads no maps (an independent look) and a `wildcard` hunter aimed at code the maps call safe.
4. **Hunt → Validate**, pipelined: each hunter's findings go straight to their skeptics. The ten mechanical source-to-sink angles (injection, unsafe parsing, secrets and crypto, config and the like) run on `cheapModel`, one task per component. Authentication, access control, privilege escalation, tenant isolation, side doors, authz caching, logic, chains and bespoke tasks run on `deepModel`, split finely so the compute lands there. Every agent that isn't a hunter runs on `deepModel` too.
5. **Critic**: after each round, one agent gets what every hunter examined, left open and flagged, plus all findings so far, and returns tasks for gaps, variants of confirmed bugs, and attack chains. It stops at no new tasks, `maxRounds`, or the agent cap.
6. **Report**: one agent dedupes, groups by root cause, and writes the theme files and `report.md`.

If the run dies, relaunch with the same `scriptPath` and args plus `resumeFromRunId`; finished agents replay from cache. Runs are samples, not proofs: a second run finds things the first missed.

No Workflow tool: `workflow.js` is the spec. Run the same phases with the same prompts as background subagents, about ten at a time, keeping the two barriers: all maps finish before planning, and each round finishes before its critic.

## 4. Present

Read `report.md`. Reply with the overall risk, counts by status, the themes as `severity | theme | finding count`, the top confirmed findings as `severity | file:line | one line`, and the path to the report. Don't paste the report.

## Never

- Edit, commit or push the repository's own files.
- Send anything to a deployed system or a third-party service. Proofs of concept run locally, against this checkout.
- Copy a secret value or personal data into any file. Cite `file:line` and redact.
- Keep a finding that no agent traced to `file:line`.
