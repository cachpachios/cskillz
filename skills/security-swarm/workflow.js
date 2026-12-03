export const meta = {
  name: 'security-swarm',
  description: 'Security audit swarm: recon, architecture maps, one hunter per component x angle, adversarial validation per finding, grouped report',
  phases: [
    { title: 'Recon', detail: 'components, stacks, entry points' },
    { title: 'Map', detail: 'attack surface, authn, authz, trust boundaries, sensitive data, supply chain' },
    { title: 'Plan', detail: 'allocate hunters: component x angle, gated on what applies, plus bespoke risks' },
    { title: 'Hunt', detail: 'one agent per task; mechanical angles on a cheap model, the rest on a strong one' },
    { title: 'Validate', detail: 'one skeptic per finding, a second, blind one for confirmed high and critical' },
    { title: 'Critic', detail: 'coverage gaps, variants and attack chains become the next round' },
    { title: 'Report', detail: 'dedupe, group by root cause, write the report and theme files' },
  ],
}

// args: { repo, runDir, skillDir, components?, maxRounds?, maxTasks?, deepModel?, cheapModel? }
const A = args || {}
const { repo: REPO, runDir: RUN, skillDir: SKILL } = A
if (!REPO || !RUN || !SKILL) throw new Error('args.repo, args.runDir and args.skillDir are required')
const MAX_ROUNDS = A.maxRounds || 3
const MAX_TASKS = A.maxTasks || 250
const AGENT_CAP = 950 // the workflow runtime stops at 1000 agents
const RESERVE = 50 // the last agent slots go to validating findings claimed high or critical
const HIGH = ['critical', 'high']
const DEEP_MODEL = A.deepModel || 'opus'
const CHEAP_MODEL = A.cheapModel || 'haiku'
// Source-to-sink pattern classes: a cheap model finds these. Everything else (authn, authz, boundaries,
// logic, chains, custom, baseline, wildcard) and every agent that isn't a hunter gets the strong model.
const MECHANICAL = new Set(['injection', 'unsafe-parsing', 'web-client', 'files-and-requests', 'secrets-and-crypto',
  'data-leaks', 'supply-chain', 'infra-and-config', 'resource-abuse', 'mobile-and-desktop'])

let spawned = 0
const run = (prompt, opts) => { spawned++; return agent(prompt, { model: DEEP_MODEL, ...opts }) }
const uniq = tasks => [...new Map(tasks.map(t => [t.id, t])).values()]

const str = { type: 'string' }
const arr = items => ({ type: 'array', items })
const obj = props => ({ type: 'object', properties: props, required: Object.keys(props) })
const severity = { type: 'string', enum: ['critical', 'high', 'medium', 'low'] }
const FINDINGS = arr(obj({ id: str, title: str, severity, location: str }))
const TASK = obj({ id: str, component: str, angle: str, focus: str, paths: arr(str) })
const RECON = obj({ system: str, components: arr(obj({ name: str, paths: arr(str) })) })
const MAP = obj({ summary: str, findings: FINDINGS })
const PLAN = obj({ tasks: arr(TASK), skipped: arr(str) })
const HUNT = obj({ examined: str, findings: FINDINGS, open: arr(str), leads: arr(str), hardening: arr(str) })
const VERDICT = obj({ verdict: { type: 'string', enum: ['confirmed', 'refuted', 'needs-context'] }, severity, reason: str })
const REPORT = obj({ risk: str, confirmed: { type: 'number' }, themes: { type: 'number' }, top: arr(str) })

const CTX = `Repository: ${REPO}
Audit run directory: ${RUN}. Write only inside it, never touch the repository's own files.
First read ${SKILL}/rules.md in full and follow it.`

const MAPS = [
  ['attack-surface', 'Every way input enters the system: HTTP, GraphQL, gRPC and WebSocket routes, webhooks, queue consumers, scheduled jobs, CLI and admin tools, upload, import and file parsers, debug and internal endpoints. One table row per entry point or route group: location, transport, authentication required, authorization check, input shape. Flag entry points that look exposed by accident.'],
  ['authn', 'How identity is established for users, services and machines: signup, login, password reset, MFA, SSO, OAuth and OIDC, sessions and tokens (issue, store, validate, refresh, revoke), API keys, service-to-service credentials. The lifecycle of each credential type.'],
  ['authz', 'How authorization is enforced: where checks live (gateway, middleware, decorators, handlers, data layer, row-level security), the role, permission, ownership and tenant model, and how a resource id in a request is tied to the caller. Where authorization state is cached or memoized. A matrix of endpoints or route groups against the check guarding each. Name the dominant pattern, then every deviation from it.'],
  ['trust-boundaries', 'Components, networks and third parties, what each trusts and why. Where input is validated, normalised and encoded. Outbound requests (the SSRF surface). Which component holds which secret and how it is loaded. What the client is trusted to decide that the server should.'],
  ['sensitive-data', 'Inventory of sensitive data (credentials, tokens, personal and health data, payment data, internal secrets): where it is collected, stored, encrypted, cached, logged, exported, sent to third parties, retained and deleted, and who can read it.'],
  ['supply-chain', 'Dependencies and lockfiles, build and CI/CD pipelines (triggers, token permissions, secrets exposure, untrusted input reaching scripts), containers, IaC and cloud config, environment and config loading, release and artifact integrity.'],
]

const results = [] // validated findings, from maps and hunters
const hunts = [] // hunter returns: coverage, open candidates, leads, hardening

// ---- validation: one skeptic per finding, a second, blind one for confirmed high/critical
const validatePrompt = (f, pass) => `${CTX}
You are skeptic ${pass} for the candidate security finding ${RUN}/findings/${f.id}.md. Try to prove it wrong.
Treat the file as claims to check, not reasoning to follow. Follow the validation procedure in rules.md. Do not open any other ${f.id}.v*.md file: your verdict must be independent.
Write your verdict to ${RUN}/findings/${f.id}.v${pass}.md in the verdict format, replacing any earlier copy.`

const verdict = (f, status, v, reason) => ({ ...f, status, severity: v ? v.severity : f.severity, reason: v ? v.reason : reason })
async function validate(f) {
  if (spawned >= AGENT_CAP - (HIGH.includes(f.severity) ? 0 : RESERVE)) { log(`agent cap reached: ${f.id} left unvalidated`); return verdict(f, 'unvalidated', null, 'agent cap') }
  const v1 = await run(validatePrompt(f, 1), { label: `validate:${f.id}`, phase: 'Validate', schema: VERDICT })
  if (!v1) return verdict(f, 'unvalidated', null, 'validator failed')
  if (v1.verdict !== 'confirmed' || !HIGH.includes(v1.severity) || spawned >= AGENT_CAP) return verdict(f, v1.verdict, v1)
  const v2 = await run(validatePrompt(f, 2), { label: `validate2:${f.id}`, phase: 'Validate', schema: VERDICT })
  if (!v2) return verdict(f, 'confirmed', v1)
  return v2.verdict === 'refuted' ? { ...verdict(f, 'disputed', v2), severity: v1.severity } : verdict(f, v2.verdict, v2)
}
const validateAll = fs => parallel(fs.map(f => () => validate(f)))

// ---- recon
const recon = await run(`${CTX}
You are the recon agent of a security audit. Scope from the user: ${A.components || 'the whole repository'}.
Map the system; do not hunt for bugs. Split the scope into components (separately deployed or clearly separate units): name, root paths, kind (backend, frontend, worker, library, infra, mobile, CLI), language and framework, how each is reached, what each talks to, how it is deployed. Note what is out of scope: vendored, generated and third-party code.
Write ${RUN}/recon.md, at most about 150 lines. Return the components.`, { label: 'recon', phase: 'Recon', schema: RECON })
if (!recon) throw new Error('recon agent failed')
log(`${recon.components.length} components: ${recon.components.map(c => c.name).join(', ')}`)

// ---- architecture maps; their findings validate in the background while planning and hunting run
const maps = (await parallel(MAPS.map(([id, focus]) => () => run(`${CTX}
You are an architecture mapper for a security audit. Read ${RUN}/recon.md first.
Map: ${id}. ${focus}
Cover every component in scope. Cite file:line for every claim; this map is the shared ground truth for the hunters that follow, so precision beats prose.
Write ${RUN}/architecture/${id}.md.
If the map exposes a concrete vulnerability that meets the bar in rules.md (for example a route missing the check all its siblings have), also write it as a finding: ${RUN}/findings/map--${id}.NN.md.
Return a summary of at most five lines and the findings you wrote (id = file name without .md).`, { label: `map:${id}`, phase: 'Map', schema: MAP })))).filter(Boolean)
const mapValidation = validateAll(maps.flatMap(m => m.findings)).then(vs => { results.push(...vs.filter(Boolean)) })

// ---- plan
const plan = await run(`${CTX}
You are the planner of a security audit swarm. Read ${RUN}/recon.md, every file in ${RUN}/architecture/, and ${SKILL}/angles.md.
Allocate hunter tasks. A task is one agent pursuing one angle in one component, or in one slice of a big component.
- Gate every angle on its Applies line, per component: run it only where the component contains what Applies names. Decide from recon, the maps or a quick grep; never guess either way. Record each skip in skipped as "angle / component: reason".
- Angles whose Applies line says "once for the repository" run as a single task with component "repo".
- Spend depth where reasoning pays. Mechanical angles run on a cheap model: one task per component, split only if it is too big for one pass. They are: ${[...MECHANICAL].join(', ')}.
- Every other angle runs on the strongest model. Split those finely, per flow, route group or resource family, so each agent can trace its slice end to end: authz over 150 routes becomes one task per route group.
- Every component gets a baseline and a wildcard task. Never skip those two.
- Add bespoke tasks, angle "custom", for risks specific to this system that the catalog misses: business rules, money, quota and state-machine flows, tenant boundaries, domain workflows, and every deviation the maps flagged.
- Order tasks most promising first: code that parses external input or makes auth decisions before the rest. Caps cut from the end.
- At most ${MAX_TASKS} tasks. If you must cut, cut the least likely and record the cuts in skipped.
- focus tells the hunter exactly what to look at: entry points, files, the hypothesis. paths are the roots to search.
Task id: <angle>--<component>[--<slice>], lowercase, only [a-z0-9-], unique.
Write ${RUN}/plan.md with a task table and a skipped table. Return the same.`, { label: 'plan', phase: 'Plan', schema: PLAN })
if (!plan) throw new Error('planner failed')
log(`round 1: ${plan.tasks.length} hunters, ${plan.skipped.length} pairs skipped`)

// ---- hunt -> validate, in rounds; the critic decides whether another round is worth it
const huntPrompt = t => `${CTX}
You are a security hunter. Task ${t.id}: angle "${t.angle}" in component "${t.component}", paths: ${t.paths.join(', ')}.
Focus: ${t.focus}
Read the "## ${t.angle}" section of ${SKILL}/angles.md; if there is none, the focus above is your brief.
${t.angle === 'baseline'
    ? "Do not read the architecture maps, the plan or any other agent's output: you are the independent look, worth most when you don't share their assumptions."
    : `Read the maps in ${RUN}/architecture/ that bear on your task (always authz.md and attack-surface.md) to build on the system's known patterns instead of re-deriving them. They are claims: verify what your findings depend on.`}
Stay on your angle; other hunters cover the rest. Go deep rather than wide: enumerate every candidate site in your slice, trace each from attacker-controlled source to sink, and look for mitigations along the path before you write anything down.
First delete whatever an earlier attempt at this task left: ${RUN}/hunts/${t.id}.md and ${RUN}/findings/${t.id}.*
Write each finding that meets the bar in rules.md to ${RUN}/findings/${t.id}.NN.md (NN = 01, 02, ...), in the finding format. Write ${RUN}/hunts/${t.id}.md in the hunt log format.
Return what you wrote: the findings (id = file name without .md), and your log's open candidates, leads and hardening notes, one line each. Empty lists are fine.`

const done = new Set()
let tasks = uniq(plan.tasks)
const room = () => Math.floor((AGENT_CAP - spawned) / 3) // a task costs a hunter plus about two validators
for (let round = 1; ; round++) {
  const fresh = tasks.filter(t => !done.has(t.id))
  const cap = Math.min(MAX_TASKS, room())
  const batch = fresh.slice(0, cap)
  if (fresh.length > cap) log(`round ${round}: dropped ${fresh.length - cap} tasks over the cap of ${cap}: ${fresh.slice(cap).map(t => t.id).join(', ')}`)
  batch.forEach(t => done.add(t.id))
  const validated = await pipeline(batch,
    async t => {
      const h = await run(huntPrompt(t), { label: `hunt:${t.id}`, phase: 'Hunt', schema: HUNT, model: MECHANICAL.has(t.angle) ? CHEAP_MODEL : DEEP_MODEL })
      if (h) hunts.push({ id: t.id, ...h })
      return h
    },
    h => (h ? validateAll(h.findings) : []))
  results.push(...validated.filter(Boolean).flat().filter(Boolean))

  if (round >= MAX_ROUNDS || room() < 5) { if (room() < 5) log('agent budget nearly spent, stopping rounds'); break }
  const index = results.map(f => `${f.id} | ${f.status} | ${f.severity} | ${f.title}`).join('\n')
  const coverage = hunts.map(h => [h.id, `examined: ${h.examined}`, ...h.open.map(o => `open: ${o}`), ...h.leads.map(l => `lead: ${l}`)].join(' | ')).join('\n')
  const next = await run(`${CTX}
You are the completeness critic after round ${round} of a security audit swarm. Read ${RUN}/plan.md, the maps in ${RUN}/architecture/, and the "##" headings of ${SKILL}/angles.md. Open a hunt log in ${RUN}/hunts/ only when a line below needs more detail.
Hunters so far (id | examined | open candidates | leads):
${coverage || '(none)'}
Findings so far (id | status | severity | title):
${index || '(none)'}
Propose the next round of hunter tasks, only where there is a real gap:
- a component, entry point or route group no hunter examined, or examined shallowly
- an angle skipped for a reason that does not hold up
- open candidates and leads nobody followed up
- variants: a confirmed bug whose pattern likely repeats elsewhere (the same mistake in sibling handlers, other callers of the same helper)
- chains: findings, refuted low-impact ones included, that combine into higher impact (an id leak plus a missing ownership check). The focus states the chain hypothesis and the finding ids it builds on.
angle must be a "##" id from angles.md or "custom". A variant keeps its original finding's angle; a chain is "custom".
Already run, do not repeat: ${[...done].join(', ')}
At most ${Math.min(room(), MAX_TASKS)} tasks, same id rules as the plan. No tasks is the right answer when coverage is good.
Append "## Round ${round + 1}" to ${RUN}/plan.md with the new tasks and why. Return them; skipped may be empty.`, { label: `critic:${round}`, phase: 'Critic', schema: PLAN })
  tasks = next ? uniq(next.tasks).filter(t => !done.has(t.id)) : []
  if (!tasks.length) { log(`critic: coverage complete after round ${round}`); break }
  log(`round ${round + 1}: ${tasks.length} hunters`)
}
await mapValidation

// ---- report
const count = s => results.filter(f => f.status === s).length
const STATUSES = ['confirmed', 'disputed', 'needs-context', 'refuted', 'unvalidated']
log(`${results.length} candidates: ${STATUSES.map(s => `${count(s)} ${s}`).join(', ')}`)
const rows = fs => fs.map(f => `${f.id} | ${f.status} | ${f.severity} | ${f.location} | ${f.title} | ${f.reason}`).join('\n') || '(none)'
const open = hunts.flatMap(h => h.open.map(o => `${h.id}: ${o}`))
const hardening = [...new Set(hunts.flatMap(h => h.hardening))]
const report = await run(`${CTX}
You are the report writer of a security audit swarm. Read ${RUN}/recon.md, the maps in ${RUN}/architecture/ and ${RUN}/plan.md. Work from the indexes below; open a finding or verdict file only when writing its theme or deciding a merge.
Findings that survived (id | status | severity | location | title | skeptic's reason):
${rows(results.filter(f => f.status !== 'refuted'))}
Refuted (id | status | severity | location | title | skeptic's reason):
${rows(results.filter(f => f.status === 'refuted'))}
Open candidates nobody resolved:
${open.join('\n') || '(none)'}
Hardening notes from hunters:
${hardening.join('\n') || '(none)'}
1. Merge duplicates conservatively: same root cause, same sink (the last step of each Path), same fix. A different endpoint, parameter or auth state is a separate finding; when unsure, keep both. Keep the clearest one and fold the others' evidence into it; add duplicate_of: <id> to the others' frontmatter.
2. Group what remains into themes by root cause, not by angle ("ownership is checked per handler and nine handlers forget it"). Each finding stays listed under its theme; prefer one systemic fix per theme over nine point fixes.
3. A finding file in ${RUN}/findings/ (not a .v1 or .v2 verdict) that appears in neither index was never validated: list it as unvalidated.
4. Write ${RUN}/report.md and one ${RUN}/themes/NN-<slug>.md per theme, following the report outline in rules.md. Agents spawned, you included: ${spawned + 1}.
Return the overall risk (one line), the confirmed count after dedupe, the theme count, and the top findings as "id: title" lines.`, { label: 'report', phase: 'Report', schema: REPORT })

return { runDir: RUN, report: `${RUN}/report.md`, agents: spawned, counts: Object.fromEntries([['candidates', results.length], ...STATUSES.map(s => [s, count(s)])]), summary: report }
