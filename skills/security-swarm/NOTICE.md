# Notice

Written from scratch; no text is copied. The design borrows ideas from these projects and write-ups:

- [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill): recon maps, coverage critic between waves, a fresh verifier per candidate, a separate hardening list.
- [anthropics/claude-code-security-review](https://github.com/anthropics/claude-code-security-review): one false-positive pass per finding, hard exclusions.
- [trailofbits/skills](https://github.com/trailofbits/skills): one markdown file per finding as the state record, conservative dedup, restate-the-claim first, variant analysis.
- [openai/codex-security](https://github.com/openai/codex-security): an independent baseline auditor with no shared context, recording rejections with their counterevidence.
- [google/mantis](https://github.com/google/mantis) and [KeygraphHQ/shannon](https://github.com/KeygraphHQ/shannon): adversarial sweeps of code called safe, assume-false-positive review, existence checks on cited code, severity capped by the capability gained.
- [usestrix/strix](https://github.com/usestrix/strix): an agent per vulnerability type × component, confirmed / ruled out / open closure states, ruling out only with a named control.
- [ghostsecurity/skills](https://github.com/ghostsecurity/skills), [getsentry/skills](https://github.com/getsentry/skills), [gadievron/raptor](https://github.com/gadievron/raptor), [protectai/vulnhuntr](https://github.com/protectai/vulnhuntr): per-vector criteria, trusted-source tables, reachability gates, source-to-sink context requests.
- Anthropic's frontier red team, Project Zero's Naptime and Big Sleep, XBOW, GitHub Security Lab's taskflows and Sean Heelan's ksmbd write-up: independent sampled runs, ranking the riskiest code first, seeding hunts from past fixes, and treating LLM judges as biased toward "real".
