# Angle catalog

Each angle is an intent: what the attacker wants and where that tends to hide. Hunters know the vulnerability classes and their sinks; the hints set direction, not a checklist. **Applies** is a gate: the planner runs no hunter where the component lacks what it names. Mechanical angles run on the cheap model (`MECHANICAL` in `workflow.js`), everything else on the strong one.

# Generalists

## baseline
**Intent:** an independent auditor with no assigned angle and none of the swarm's assumptions. Find the most serious issues in this component however you see fit, the obvious ones included: auth disabled, debug on, default credentials, security TODOs.
**Applies:** every component.

## wildcard
**Intent:** go where the plan won't. Code the maps call safe or never mention, the strangest or most intricate code (hand-rolled parsers, custom auth or crypto, clever caching), routes, parameters and methods no client ever calls. Assume the maps are wrong.
**Applies:** every component.

## fix-variants
**Intent:** a past security fix marks a mistake this team makes. Read the security-relevant commits in git history, then find the same mistake elsewhere, fixes that are incomplete or reverted, and secrets removed from the tree but still in history.
**Applies:** once for the repository, when it has git history.

## boundary-assumptions
**Intent:** each side of a boundary assumes the other did the checking. What the backend trusts because the frontend never sends it, what a worker trusts because the API validated it, what a service trusts because the gateway sets it, and where two sides parse the same data differently.
**Applies:** each pair of components that talk to each other; the slice is the boundary.

# Deep

## authentication
**Intent:** become someone else, or stay someone after you should have stopped being them. Every way an identity is established, proven, recovered, changed, delegated or ended, for users and machines alike: login, signup, reset and recovery, MFA, SSO, OAuth and SAML, sessions and tokens, API keys, service-to-service trust and identity headers.
**Applies:** anything with identities. Split per flow.
**Not:** a maintained library used as documented, verified at the call site.

## access-control
**Intent:** see or do what your role and relationships don't allow. Horizontally: another user's objects, reached through an id the request supplies and nothing ties to the caller. Vertically: privileged functions guarded wrongly or not at all. And responses that reveal more than the caller may see.
**Applies:** anything with more than one user or role. Split per route group or resource family.
**Not:** resources public by design; guards applied at router level, verified by reading the registration.

## privilege-escalation
**Intent:** turn the access you have into more. Editing your own role, or binding fields you shouldn't set (mass assignment). Inviting or granting above your rank. Minting tokens or keys with more scope than you hold. Impersonation, ownership transfer, and multi-step flows that grant on an early step and check on a late one.
**Applies:** systems where users manage roles, memberships, permissions or credentials.

## tenant-isolation
**Intent:** escape your boundary and reach another tenant's data or actions. Queries, caches, storage paths, search indexes, background jobs, exports and admin tools that forget the tenant, take it from the request, or accept cross-tenant references.
**Applies:** multi-tenant systems.

## side-doors
**Intent:** the main route is guarded; another route to the same thing isn't. For each sensitive resource or action, list every way to reach it: older API versions, mobile or partner APIs, export, import and bulk endpoints, search, reports, nested GraphQL resolvers, WebSocket messages, file URLs, email links, webhooks and user-triggered jobs, undo, restore and preview modes. Find the one that skips, weakens or reorders the check.
**Applies:** any sensitive resource reachable in more than one way.
**Not:** routes that demonstrably pass through the same enforcement point, verified by reading it.

## authz-caching
**Intent:** authorization computed once, then applied to the wrong principal, request or moment. Cache keys missing the user, tenant or scope. Caches filled by one principal, or by a job with full rights, then read by another. "Fetch broad, filter in memory" with a path that skips or misapplies the filter. Grants that survive role changes, removal or logout. Request context leaking across requests through async-local storage, thread pools, singletons or pooled connections. Trace a concrete sequence: A's request fills it, B's read gets A's grants or data.
**Applies:** anything that caches or memoizes identity, permissions, membership, or results filtered by them.
**Not:** caches keyed on the full identity and scope and invalidated on every write to the source, verified.

## business-logic
**Intent:** break the product's own rules. Values the client shouldn't decide (price, quantity, role, owner, status), steps skipped or replayed, state transitions not enforced server side, limits enforced only in the UI, credit, coupon, trial and referral abuse, rounding that can be farmed. Read the domain first; this is where scanners are blind.
**Applies:** always.
**Not:** permissive behaviour that is clearly a product decision. Ask in the hunt log when unsure.

## concurrency
**Intent:** win a race. Check-then-act on money, quotas, inventory, one-time tokens and uniqueness without a transaction, lock, atomic update or constraint, and handlers that aren't idempotent under retries. State the concurrent sequence that wins.
**Applies:** anything with balances, limits, single-use items or uniqueness.
**Not:** paths guarded by a DB constraint or row lock, verified in schema or code.

## async-entry-points
**Intent:** the doors that aren't HTTP requests get less scrutiny. Webhooks that skip signature checks on the raw body, allow replay, or trust payload fields. Queue consumers and jobs acting with system rights on user-influenced data. Scheduled tasks with open triggers. WebSocket and subscription channels that authenticate once and never authorize.
**Applies:** webhooks, queues, workers, cron, real-time channels.

## edge-trust
**Intent:** the layers in front of the app can be lied to. Client-settable forwarding and identity headers trusted for allowlists, rate limits or identity. `Host` used to build links. Caches that serve one user's response to another or can be poisoned. Proxy and app parsing the same request differently.
**Applies:** apps behind proxies, CDNs, gateways or HTTP caches.

## parser-differentials
**Intent:** the check and the use disagree about what the input means. Validation done on a different representation than the one used: URL parsing, path normalisation, Unicode and case folding, double decoding, type juggling (an array where a string was expected), unanchored regexes, identifiers normalised differently across signup, login, SSO linking and invites.
**Applies:** any allowlist, denylist, normaliser or parser guarding a security decision.

## fail-open
**Intent:** errors that grant instead of deny. Exceptions swallowed around checks, missing config or a failed lookup treated as "no restriction", ignored verify results, an empty allowlist meaning allow-all, a policy-service timeout defaulting to allow.
**Applies:** any security decision that can error.

## memory-safety
**Intent:** corrupt memory from input. Lengths, sizes and indexes taken from untrusted data, integer overflow in size math, lifetime bugs on error paths, format strings, unsafe and FFI boundaries.
**Applies:** C, C++, unsafe Rust, cgo, JNI, native extensions.
**Not:** code that only processes trusted build-time input.

## llm-and-agents
**Intent:** untrusted text steering a model that holds tools or other people's data. Indirect prompt injection from documents, pages, emails or tickets. Model output reaching sinks unchecked. Tools with more authority than the requesting user. Exfiltration through rendered links and images. Shared memory or vector stores without tenant filtering. Runaway loops and spend.
**Applies:** code that calls LLMs or exposes tools to them.
**Not:** injection into a model with no tools and no private data, whose output only the same user sees.

# Mechanical

## injection
**Intent:** untrusted data interpreted instead of stored: as SQL or NoSQL, a shell command or its arguments, code, a template or expression, an LDAP or XPath filter, a header, a regex, a spreadsheet formula. Look where data meets an interpreter: raw query APIs and ORM escape hatches, process spawning, eval and templates compiled from input, request objects passed whole as filters, string-built headers and emails.
**Applies:** any component with an interpreter in reach of input; skip the interpreters it doesn't use.
**Not:** values only in bound parameters, argv arrays with fixed binaries, auto-escaping templates given data as context.

## unsafe-parsing
**Intent:** complex input parsed with dangerous power. Native deserialization (pickle, Java, YAML, PHP, .NET type handling), XML with external entities, archives that extract outside their directory or explode, untrusted files fed to native parsers, recursive merges that pollute prototypes.
**Applies:** anything that turns outside bytes or nested objects into objects or files.
**Not:** plain JSON into plain data; parsers with entities disabled, verified at construction.

## web-client
**Intent:** make the browser work against its user. XSS through raw-HTML escape hatches, markdown and URL sinks. CSRF on cookie-authenticated state changes. Open redirects that leak tokens. Credentialed CORS that trusts too much. Framing, `postMessage` and token storage that turn any of these into account takeover.
**Applies:** web frontends and the servers that render or serve them.
**Not:** framework-escaped output; CSRF against header-token APIs; missing headers with no concrete attack.

## files-and-requests
**Intent:** make the server read, write or fetch where it shouldn't. Paths built from input (traversal, absolute-path joins, symlinks). Uploads that execute, or are served inline from the app's origin. Outbound requests to attacker-chosen hosts: SSRF to metadata and internal services, including via redirects, DNS rebinding and HTML renderers.
**Applies:** filesystem or object-store paths, uploads, outbound fetches influenced by input.
**Not:** paths verified inside a fixed base after resolution; fetches to a fixed host with only the path from input.

## secrets-and-crypto
**Intent:** secrets that leak, or crypto that doesn't protect. Credentials committed in code or config (history belongs to fix-variants, CI to supply-chain). Weak or misused primitives: fast hashes for passwords, ECB, static IVs, unauthenticated encryption, hand-rolled schemes. Predictable tokens. TLS verification turned off. Secrets compared in non-constant time.
**Applies:** always for secrets; crypto wherever it is used.
**Not:** placeholders and publishable keys; MD5 or SHA-1 for non-security uses.

## data-leaks
**Intent:** sensitive data escaping through side channels. Logs, traces, error trackers and analytics. Stack traces and debug output returned to clients. Secrets shipped in frontend bundles. Personal data in URLs. Data sent to third parties beyond need.
**Applies:** anything that logs, reports errors or ships code to clients.
**Not:** non-sensitive ids; generic errors with correlation ids.

## supply-chain
**Intent:** compromise through what the code is built from and how. Reachable vulnerable dependencies (from your own knowledge; no network lookups), unpinned or confusable packages, install scripts that fetch code, CI workflows that run untrusted input with secrets or write tokens.
**Applies:** once for the repository, when it has manifests, lockfiles, build scripts or CI config.
**Not:** vulnerable versions whose affected code is never reached; dev-only dependencies that never ship.

## infra-and-config
**Intent:** the deployment undoes the code's protections. Privileged containers, secrets in images, public storage, admin ports open to the world, wildcard IAM, open backend-as-a-service rules, dangling DNS, debug modes, default credentials, and insecure defaults when a variable is missing.
**Applies:** once for the repository, unless components deploy separately: Dockerfiles, Kubernetes, IaC, cloud and app config.
**Not:** local-only dev config that never deploys (verify).

## resource-abuse
**Intent:** one cheap request costs the server or the company a lot. ReDoS, unbounded sizes, depth and pagination, decompression bombs, GraphQL depth and alias batching, and missing throttles on login, OTP, reset, messaging and paid operations.
**Applies:** public or authenticated endpoints.
**Not:** volumetric flooding.

## mobile-and-desktop
**Intent:** the client app as an attack surface. Insecure local storage, exported components and deep links that trust their parameters, WebView and Electron bridges reachable from web content, IPC without peer checks, TLS checks disabled in release builds.
**Applies:** mobile, desktop and Electron apps.
**Not:** debug-only config excluded from release builds (verify).
