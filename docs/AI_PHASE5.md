# Phase 5: production readiness and portfolio review

> Historical Phase 5 snapshot. Later fictional-data cloud verification passed both browser and real-integration jobs; see [the current cloud report](CLOUD_VERIFICATION.md). Use [the current LinkedIn description](LINKEDIN_PROJECT.md), not the older draft below.

## Decision

**Portfolio-ready as a local-first frontend and AI engineering prototype; not production-ready as a public, multi-user AI helpdesk.** The current Vercel deployment remains a static Vite SPA. This phase did not deploy, commit, push or change the Agensi Skill package. No new provider, model, backend platform or paid dependency was introduced.

## Architecture reviewed

| Layer | Current behavior | Production boundary |
| --- | --- | --- |
| React SPA | Four localized routes/workflows, RTL Arabic, themes, responsive layouts, lazy pages, LocalStorage tickets and separate demo records. | Data belongs to a browser origin, not to an authenticated organization. Browser storage and backups are not encrypted. |
| Ticket AI | One privacy-reduced ticket goes to a loopback Node API; versioned input and structured output are validated. Demo/Mock is visibly simulated. | No shared user identity, authorization, quotas or provider budget controls. Do not expose port 8787 publicly. |
| Automation | A deduplicated local bridge can call an n8n webhook; only a human can apply ticket changes. | A real n8n workflow run remains unverified on this 8 GB laptop. No notifications are sent. |
| Knowledge/RAG | Approved text/Markdown is chunked and lexically retrieved for live Ollama; retrieved passages appear with source IDs. | Template-scoped local file is not tenant-isolated. A retrieved passage is context, not a verified citation or a correct answer. Real Ollama RAG verification remains pending. |
| Monitoring | Aggregate-only counters separate working/demo and Mock/Ollama/Gemini attempts and feedback. | Local file is cumulative, unauthenticated and not a production observability system. The model-accuracy evaluation did not run under the memory guard. |

The [README architecture and workflow diagrams](../README.md#architecture) show the trust boundaries. AI input/output schemas are in [`AI_DATA_CONTRACT.md`](AI_DATA_CONTRACT.md), with implementation detail in [`AI_PHASE1.md`](AI_PHASE1.md) through [`AI_PHASE4.md`](AI_PHASE4.md).

## Security and privacy audit

- **Authentication and authorization: blocking for public backend deployment.** The AI service binds to `127.0.0.1` and checks browser `Origin`, but this is not authentication. Local processes can omit `Origin`. The knowledge API can return full article text and groups articles by template, not authenticated tenant. Public deployment needs user identity, tenant isolation, object-level authorization, abuse/rate controls and protected persistence before any AI endpoint or knowledge store is exposed.
- **Input and output validation: implemented local safeguards.** The AI route checks JSON content type, a 64 KiB body limit, a versioned JSON Schema and runtime guards, one-ticket scope and privacy flags. Knowledge uploads, search and feedback have bounds and runtime validation. Provider output is parsed and checked against a structured schema and allowed catalog IDs before display. The client checks the response envelope again; stale revisions block applying changes. These checks do not prove the model is correct.
- **Prompt injection: residual model risk.** Ticket and article text are placed in the lower-trust data message; system instructions tell the model to treat them as untrusted. The model has no arbitrary tool execution or URL fetching. Structured output and human review reduce, but cannot eliminate, malicious text influence, hallucinations or sensitive-data leakage in prose. Source references are attached by retrieval, not invented by model output.
- **Secrets: server-side only.** `GEMINI_API_KEY` belongs in the Node server process environment, never a `VITE_` variable, LocalStorage, a URL or Git. `.env` and `.env.*` are ignored, with a deliberately key-free [`.env.example`](../.env.example). A repository scan for common OpenAI/Gemini key shapes outside the Skill/release directories found no matches. This is a limited pattern scan, not a full secret-scanning service.
- **Personal data: not fully removed by export flags.** Requester name and notes are excluded from AI analysis, but titles, descriptions, department text and custom labels may contain personal information. Gemini sends supplied ticket text to an external provider if explicitly selected. Knowledge articles, automation execution metadata and local files require private handling and retention policy. The monitoring summary stores counters and random event IDs, not raw tickets or API keys.
- **Human approval and isolation: preserved.** Neither model output nor n8n automatically changes a ticket or sends a response. Operators select and approve edits; rejections leave tickets unchanged. Demo tickets are a separate browser dataset and are never submitted to the normal automation flow. Simulated responses and metrics are labeled as such.
- **Dependencies:** `npm audit --json --cache .npm-cache` reported **0 known advisories** across 143 installed dependencies (21 production, 118 development, others optional/peer) again on 2026-12-31. No dependency was changed merely for novelty. Audit data can change and does not replace code review.

## Performance, resilience and accessibility

- Lazy route loading remains in place. The knowledge corpus is bounded (50 articles, 20,000 characters each); lexical retrieval avoids an additional heavy model or vector service. The AI provider call has a 60-second timeout.
- Ticket-details automation now polls every four seconds **only while a job is processing**, skips hidden tabs, and checks again when the tab becomes visible. This avoids recurring idle requests on a page with no job. The existing retry and stale-result guards remain.
- If a static host rewrites unavailable `/api/ai/analyze` or feedback requests to HTML with HTTP 200, the client now reports AI unavailability or keeps feedback retryable instead of treating HTML as a valid result/receipt. Offline knowledge/monitoring paths continue to show their existing localized error states; tickets remain usable without Ollama or n8n.
- Existing browser coverage checks RTL, mobile width, keyboard navigation, themes, contrast, dialog focus, storage preservation and human approval. Phase 5 adds an offline SPA-fallback regression. No formal screen-reader usability study or measured Core Web Vitals audit was performed.

## Environment and deployment instructions

1. **Local frontend only:** install Node.js 24 and run `npm ci`, then `npm run dev -- --host 127.0.0.1 --port 5186 --strictPort`. The dashboard works without the AI server; AI/knowledge/monitoring show unavailable states. Use **Try Demo** for fictional tickets.
2. **Local simulated AI (optional):** in a second terminal set `$env:AI_PROVIDER='demo'` and run `npm run ai:start`. The service binds to loopback port 8787, and Vite proxies local `/api/*` requests. `.env.example` documents values but is not loaded automatically. The 8 GB laptop must not run n8n and Ollama together under memory pressure.
3. **Local Ollama or Gemini (optional):** follow the earlier phase setup, confirm sufficient RAM before Ollama, and set provider variables **only for the server**. Use organizational approval before sending live text to Gemini. A missing provider is an error, never a silent fallback to Mock.
4. **Existing Vercel project:** do not deploy as part of this phase. After approval, use a preview of the **same project**, install from lockfile, run checks, build `dist/`, and verify client routes by direct navigation and refresh. The existing [`vercel.json`](../vercel.json) provides the SPA rewrite. Do not set `VITE_GEMINI_API_KEY` or assume the local Node process, `.local/` files, Ollama or n8n will exist on Vercel. [Vercel's Vite guide](https://vercel.com/docs/frameworks/frontend/vite) documents SPA behavior and the browser exposure of `VITE_` values; [environment variable guidance](https://vercel.com/docs/environment-variables) distinguishes server secrets from public build-time configuration.
5. **Before any public AI backend:** design authenticated API and tenant-aware persistent storage, TLS, per-user authorization and rate limits, secure secrets/rotation, logging redaction, data retention/deletion, incident handling, provider budgets and independent prompt-injection/privacy review. Only then specify a deployment target and integration contract. The current loopback server and local n8n workflow are not drop-in Vercel Functions.

## Portfolio assets

- [Arabic mobile/dark monitoring screenshot](screenshots/monitoring-ar-mobile-dark.png) and [French desktop/light monitoring screenshot](screenshots/monitoring-fr-desktop-light.png) were produced by browser tests using fictional data and mocked monitoring responses. They do **not** show live model results.
- **Concise LinkedIn description:** “I built ResolveFlow AI, a multilingual, local-first helpdesk dashboard with React, TypeScript and a separate Node AI service. It demonstrates structured Ollama/Gemini ticket recommendations, lexical knowledge retrieval with source references, an n8n webhook bridge, human-approved changes and privacy-conscious monitoring. I designed clear Mock/real boundaries, RTL Arabic support and automated unit/browser coverage. The public Vercel site is frontend-only; live n8n and real RAG evaluation remain openly documented as unverified on my 8 GB laptop.”
- The README contains Mermaid architecture and approval-flow diagrams. Screenshot files remain local and uncommitted pending owner review; no private ticket or Skill-package data is included.

## Verification and remaining gates

| Check on 2026-12-30/31 | Actual result |
| --- | --- |
| `npm run typecheck` | Passed across app, server and test TypeScript projects after Phase 5 code edits. |
| `npm run lint` | Passed. |
| `npm test` | 190/190 passed in 11 files. Provider calls in unit tests are mocked. |
| `npm run build` | Passed; Vite transformed 2,373 modules. No public backend was bundled. |
| `npm audit --json --cache .npm-cache` | 0 reported advisories across 143 installed dependencies. |
| Secret-pattern scan outside Skill/release | No matching files for the checked common OpenAI/Gemini key shapes; not a comprehensive secret audit. |
| Phase 5 focused browser attempt | 6 cases ran with one Edge worker on English desktop and Arabic mobile. The two AI HTML-fallback and two feedback HTML-fallback cases passed. The two idle-poll assertions failed because React StrictMode performs two initial effect runs in development, while the test incorrectly required exactly one initial request. The test now compares the settled request count across a full polling interval; that correction has **not yet been rerun**. |
| Final browser rerun | **Pending:** after the attempt, free RAM fell to roughly 0.9–1.1 GB. No additional browser was launched under this pressure. The corrected idle-poll test and broader AI/automation regressions remain to be verified. |
| Prior Phase 4 browser results | Historical: 32 localized monitoring cases and 6 AI review cases passed before Phase 5. They do not verify the new Phase 5 code. |
| Real Ollama RAG, n8n workflow, live Gemini | Not run or newly verified in Phase 5. Mock tests do not establish live integration quality. |

A successful static frontend build does not close the public-backend security gates above. The owner chose to close this phase with the corrected browser rerun pending under current memory pressure. Rerun it when at least about 1.5 GB RAM is free, using one worker and the simulated backend only. No memory-safety check should be bypassed to obtain a test pass.
