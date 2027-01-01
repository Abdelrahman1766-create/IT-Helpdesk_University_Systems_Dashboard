# IT Helpdesk Dashboard

A multilingual, local-first helpdesk and AI implementation portfolio project. Operators manage working tickets in the browser, explore a demo workspace, and optionally run a **separate local AI service** for reviewed recommendations. A dedicated public-demo build uses only fictional starter tickets and its own session-scoped store. A Vercel site must not be described as running this build until its deployed assets are verified; Vercel does **not** host Ollama, n8n, a shared database, or the AI API.

**Stack:** React 19, Vite 8, TypeScript, React Router, Framer Motion, LocalStorage, Node.js, Ollama or optional Gemini, lexical retrieval, Vitest and Playwright. The UI supports English, Arabic (RTL), Russian and French, plus light and dark themes.

## What This Demonstrates

- Ticket workflows with validated local persistence, separate demo/working datasets, import/export, backups and recovery.
- Versioned, privacy-reduced AI input; server-side provider selection; structured, validated output; explicit human approval before ticket changes. Draft replies are never sent.
- A local n8n webhook bridge with deduplication and retry, verified with fictional data on a standard GitHub Actions runner; it has not been run on this memory-constrained laptop.
- Lightweight knowledge ingestion and lexical retrieval for local Ollama, with source references displayed as review context, **not proven grounding**.
- Aggregate-only AI monitoring with simulated/real provider separation and a fictional evaluation harness. In cloud run #4, real Qwen3 1.7B inference produced 8/8 valid responses and 75% category accuracy, but 0/6 correct assigned priorities on the six cases requiring one.

## Architecture

```mermaid
flowchart LR
  U[Operator] --> SPA[React SPA]
  SPA --> LS[(Normal build: browser LocalStorage<br/>working + demo tickets)]
  SPA --> PD[(Public-demo build: sessionStorage<br/>demo tickets only)]
  SPA -->|local API, optional| API[Loopback Node service]
  API -->|validated request| P{Selected provider}
  P -->|simulated| M[Mock]
  P -->|local inference| O[Ollama]
  P -->|optional server key| G[Gemini]
  API --> KB[(Local knowledge file)]
  API --> MET[(Aggregate metrics file)]
  API -.->|local webhook, fictional cloud test| N[n8n]
```

```mermaid
sequenceDiagram
  actor Operator
  participant Browser as Dashboard
  participant API as Local AI API
  participant Model as Mock / Ollama / Gemini
  Operator->>Browser: Open ticket and request analysis
  Browser->>API: Privacy-reduced, versioned ticket input
  API->>API: Validate input; retrieve local context when eligible
  API->>Model: Untrusted ticket/context as data
  Model-->>API: Structured suggestion
  API->>API: Validate schema and allowed IDs
  API-->>Browser: Suggestion + available source references
  Browser-->>Operator: Review; edit, accept, or reject
  Operator->>Browser: Explicitly approve selected changes
  Browser->>Browser: Save ticket only after approval
  Browser->>API: Metadata-only feedback event
```

## Screenshots

These are local browser-test screenshots with fictional data and simulated monitoring responses, not evidence of live AI inference.

| Arabic RTL, mobile, dark | French, desktop, light |
| --- | --- |
| ![Arabic monitoring dashboard on a mobile viewport](docs/screenshots/monitoring-ar-mobile-dark.png) | ![French monitoring dashboard on a desktop viewport](docs/screenshots/monitoring-fr-desktop-light.png) |

## Quick Start

Use Node.js 24 and run `npm install`. To use the dashboard without AI, run `npm run dev -- --host 127.0.0.1 --port 5186 --strictPort` and open <http://127.0.0.1:5186/>. Choose **Try Demo** for instant fictional data. AI, automation, knowledge management and monitoring show offline/retry states unless the local service is running.

For **simulated** AI, start another terminal with `$env:AI_PROVIDER='demo'; npm run ai:start`. No API key, model or n8n installation is needed. See [`.env.example`](.env.example) for non-secret local settings; this reference file is **not loaded automatically**. Set server variables in the server terminal, and never put `GEMINI_API_KEY` under a `VITE_` name.

For real local inference, check available RAM first and follow the [Phase 1 setup](docs/AI_PHASE1.md). Do not run Ollama and n8n together on the 8 GB test laptop. The local service binds to loopback and lacks user authentication: **do not expose it on the internet**.

### Public portfolio demo candidate

Run `npm ci`, then `npm run build:demo`. This builds the same dashboard with Vite mode `public-demo` into `dist/`; `npm run build` remains the normal working/development build. For a local preview use `npm run preview -- --host 127.0.0.1 --port 5187 --strictPort`. The public build opens directly on the dashboard with 20 fictional IT Services tickets in the selected language. It stores tickets only in `sessionStorage` under `it-helpdesk:public-demo:v1`; it does not read or write the normal `it-helpdesk:state` or legacy ticket keys. Language and theme preferences still use their separate LocalStorage keys. A tab/session closing can remove demo edits, so download the demo-only backup if needed.

The public build has no working-data switch, workspace editor, import/restore, AI export, knowledge manager, or monitoring screen. Ticket export and backup contain only the demo dataset. Demo reset requires confirmation. The Analyze action returns a **simulated, generic example** in English, Arabic, Russian or French; it sends no ticket text to an API, makes no model claim and cannot apply a change without explicit human review. All frontend `/api/*` calls are blocked in this build. Visitors can still type their own text locally, so this is not a guarantee that every future user-entered value is fictional: **do not enter real customer or private information on a public origin**. The build is not an authenticated or encrypted service.

## Deployment Boundary

The **manual, public-repository-only** GitHub Actions verification for real n8n/Ollama/RAG and browser regressions is described in [Cloud verification](docs/CLOUD_VERIFICATION.md). [Run #4](https://github.com/Abdelrahman1766-create/IT-Helpdesk_University_Systems_Dashboard/actions/runs/53013381695) completed both jobs successfully on commit `530008b`: **72/72 browser tests passed with simulated AI responses**, and real Ollama Qwen3 1.7B produced **8/8 valid responses** with a mean response time of **20.516 seconds**. The real job verified retrieval and citation matching, withheld an unsupported procedure, and exercised an n8n webhook, duplicate prevention, demo isolation, human-review flags, and an induced failure followed by retry. The browser job did not use real model responses. Locally, **208/208 unit tests**, typecheck, lint, and the production build passed for that stabilization commit. Category accuracy was **75%** and assigned priority accuracy **0/6** on the fictional evaluation cases; answer grounding remains unverified.

The Vercel project is a static Vite SPA. Its [`vercel.json`](vercel.json) specifies `npm run build:demo` for manual deployment and provides the client-route fallback; it does not deploy the local Node server. Confirm that the intended Vercel project and its manual deployment use the tested public-demo output, and verify direct navigation/refresh before calling the release live. The AI API must first gain authentication, tenant authorization, rate limiting, secure persistent storage, observability and a separately designed deployment. A Vercel environment variable alone cannot turn the loopback process into a secure public API. See [Phase 5 readiness](docs/AI_PHASE5.md) and [Vercel's Vite guide](https://vercel.com/docs/frameworks/frontend/vite).

Automatic Vercel Git deployments are disabled with `git.deploymentEnabled: false` in `vercel.json` so commits to `main` do not release these local-only AI changes. A future production release requires an explicit deployment decision and a separate review of this setting.

For the current static-demo checklist, tested build, secret boundary and remaining approval gates, see [Vercel demo readiness](docs/VERCEL_DEMO_READINESS.md).

## AI Ticket Intelligence (local Phase 1)

The ticket-details page now offers **Analyze with AI**. The browser sends one selected ticket to a separate, local Node.js service. The service validates the versioned Phase 3 AI input and a structured response, then returns a summary, category and priority suggestions, a possible solution, and a draft reply. Analysis does not change tickets. An operator must select changes and explicitly approve them; drafts are never sent. The existing LocalStorage record format is unchanged.

Start the two processes in separate terminals after `npm install`:

```powershell
$env:AI_PROVIDER = 'demo'
npm run ai:start
```

```powershell
npm run dev -- --host 127.0.0.1 --port 5186 --strictPort
```

Open <http://127.0.0.1:5186/>. Demo mode requires no key or model and is explicitly labeled **simulated**. It is an illustrative, deterministic example, not inference. For real local inference, install Ollama and run `ollama pull qwen3:1.7b`, then set `$env:AI_PROVIDER = 'ollama'` and `$env:OLLAMA_MODEL = 'qwen3:1.7b'` in the AI-server terminal before `npm run ai:start`. This 1.4 GB model was tested on an 8 GB RAM machine; another supported model can be selected. Ollama must be listening on `127.0.0.1:11434`, and model quality still requires human review. Category suggestions may be omitted when evidence or model confidence is insufficient; the stored category is never changed by analysis. The fictional four-language classification measurements and limitations are in [the AI Phase 1 report](docs/AI_PHASE1.md). For optional Gemini inference, set `AI_PROVIDER=gemini`, set `GEMINI_MODEL` to a model available to your account, and set `GEMINI_API_KEY` **only in the server process environment**. The key must never be prefixed with `VITE_`, stored in LocalStorage, or committed. Provider failures never silently become demo results.

The AI service listens on `127.0.0.1:8787`; Vite proxies `/api/ai` to it during local development. The browser sends the ticket title, description and neutral classification fields, but excludes requester name and notes. Free text can still contain personal or confidential details. Review the ticket before using Gemini, as its text is sent to Google's API. There is no authentication or rate limiting for a public AI endpoint, so **do not expose this service publicly** without a trusted authentication and abuse-control layer. The existing Vercel dashboard does not host this local backend; this phase is not deployed.

The server has a bounded request body, same-origin check, fixed provider destinations, a 60-second provider timeout and no ticket persistence. It uses [the Phase 3 input schema](docs/AI_DATA_CONTRACT.md) and a separate, validated ticket-analysis response; the older Phase 3 results-v1 contract is unchanged. Ticket content is treated as untrusted prompt data, and model output is untrusted until it passes schema and catalog validation. This is a safeguard, not a guarantee against model mistakes or prompt injection. See [the AI architecture and test report](docs/AI_PHASE1.md).

## AI Automation (local roadmap Phase 2)

Newly saved **working** tickets can start a local n8n webhook review. Demo tickets are never submitted. The browser sends the same privacy-reduced, versioned AI input to a loopback job bridge, which prevents normal duplicate submissions, records metadata-only execution logs, supports retry after failure, and validates recommendations returned by n8n. Results appear in ticket details but cannot change a ticket or send a notification without a separate human action; sending notifications is not implemented. For low-memory transport testing, the backend can explicitly accept **simulated** analysis with `AI_PROVIDER=demo` and `AUTOMATION_ALLOW_SIMULATED=1`; the review panel labels it as simulation, not real inference.

The importable workflow is [automation/n8n/helpdesk-ticket-created.json](automation/n8n/helpdesk-ticket-created.json). On Windows, [automation/start-n8n.ps1](automation/start-n8n.ps1) checks RAM/disk before installation and again before starting a pinned local n8n 2.x instance. **n8n was not run on the 8 GB test laptop:** a local installation attempt encountered memory pressure, and a later startup guard refused at 1.76 GB free RAM. The subsequent isolated GitHub Actions run executed the real workflow with fictional data, including duplicate prevention and failure/retry. See [the Phase 2 setup](docs/AI_PHASE2.md) and [cloud results](docs/CLOUD_VERIFICATION.md). Do not expose the local webhook or backend publicly.

## RAG and Knowledge Base (local roadmap Phase 3)

The working workspace has a `/knowledge` page for approved TXT/Markdown guidance. Documents are saved separately under ignored `.local/knowledge/`, with bounded size, preview, search and confirmed deletion. A lightweight multilingual lexical ranker retrieves up to three passages for **live Ollama** ticket analysis and displays their document/chunk references beside the recommendation. Demo analysis remains simulated; Gemini does not receive knowledge passages. The Phase 3 AI input schema and ticket records are unchanged, and every proposed ticket change still needs human approval. Articles may contain personal data despite the upload review step; the local service is not safe to expose publicly. See [the architecture and setup](docs/AI_PHASE3.md). Later cloud tests verified ingestion and retrieval with real Ollama, but citation presence alone did not prove that a generated procedure was supported by the source.

## AI Monitoring (local roadmap Phase 4)

Open `/monitoring` from the sidebar after starting the **local AI server**. It records validated analysis attempts, success/failure, latency, Ollama/Gemini/Mock use, retrieval outcomes, withheld category suggestions, and explicit human accept/reject/correction events. Working and demo datasets are separate. Mock is labeled simulated; its numbers do not establish model accuracy. The server stores only aggregate counters and a bounded set of random feedback event IDs in ignored `.local/monitoring/summary.json`; it does not store ticket text, requester names, notes, API keys or model responses. Do not expose this unauthenticated loopback API publicly.

The operator can adjust a suggested category/priority before explicitly approving a ticket change, or reject a suggestion without changing the ticket. If sending feedback fails, the ticket edit remains saved and the panel offers an idempotent retry while it is open. The local metrics file is not included in browser backups. `AI_MONITORING_PATH` selects a different private file for isolated testing. See [the Phase 4 report](docs/AI_PHASE4.md) for definitions, limitations and verification.

For a **real** fictional classification evaluation on a capable machine, first free at least 3 GB RAM, start Ollama without n8n, then run `$env:AI_PROVIDER='ollama'; $env:OLLAMA_MODEL='qwen3:1.7b'; npm run ai:evaluate`. The script checks available memory before each case and runs one case at a time. It does not update tickets or monitoring totals. On the current 8 GB laptop the preflight stopped at 1.77 GB free; later real-model measurements came from isolated GitHub Actions runners, not this laptop. Unit tests verify the scoring method, not model accuracy.

## Run Locally

Use Node.js 24 LTS (verification used Node.js 24.11.1). Install dependencies with `npm install`, then run `npm run dev`. Open the URL printed by Vite. If the default port is occupied, Vite selects another one.

For a fixed local review URL, run `npm run dev -- --host 127.0.0.1 --port 5186 --strictPort` and open <http://127.0.0.1:5186/>.

If the system npm cache is not writable, use `npm install --cache .npm-cache`. This workspace-local cache is ignored by Git.

## Workspace Setup

On a new browser origin, choose **Try Demo** to open a ready-to-explore, localized IT Services dataset without filling out a form, **Create Workspace** to enter an industry, organization name and workspace name, or **How It Works** for a six-step guided tour. The tour is also available from the sidebar after setup. It renders real dashboard screens with temporary in-memory demo tickets; leaving it does not change saved workspace or ticket data. The setup form also offers an empty workspace or a separate demonstration dataset. Templates cover General Business, University, IT Services, E-commerce, Telecommunications and Customer Support. Visiting another app route before setup returns to this single choice screen.

Use Settings to change organization preferences. Changing templates never changes existing tickets or their category IDs. Previously used categories remain available alongside the new defaults. Department suggestions follow the selected template; free-text department values remain supported.

The Working/Demo control selects separate datasets. Creating, editing, deleting or resetting demonstration tickets does not affect working tickets. New workspaces start empty unless demonstration data is explicitly selected.

New demonstration datasets contain 20 fictional tickets for the chosen template and interface language. All six templates have English, Arabic, Russian and French scenarios (480 scenario definitions). Language packs load on demand. Changing language or template does not replace existing demonstration records; replacement requires an explicit, confirmed reset.

## Data Management

Open Data Management from the sidebar to import CSV/JSON, export the active dataset, download/restore a full workspace backup, or export a reviewed JSON payload for future AI analysis. Files are processed locally. No ticket content is sent to a server.

Imports require file validation, column/catalog mapping where needed, a row/error/duplicate review, and confirmation. Invalid rows block import unless the user explicitly selects the valid-only workflow. Duplicate records can be skipped, cloned with new identities, or updated by UUID with additional confirmation. Similar titles are not treated as identities. Cross-dataset copies require explicit consent and cannot update the other dataset.

Ticket exports support all, filtered or selected records in the active dataset, optional notes and optional removal of designated personal fields. AI export defaults to removing those fields and excluding notes. Free text may still contain personal information: inspect the exact preview before sharing a file. A privacy-redacted ticket export is not a complete restore file.

The ticket list supports page selection, selection of all filtered records, selection review, bulk status/priority/category/department changes, and reversible archive/restore. Archived tickets are excluded from active dashboard statistics. Settings provides custom category/department management, stable IDs, category colors, usage counts and archival of unused definitions. Built-in definitions cannot be edited.

Format and safety details:

- [Data format and limits](docs/DATA_FORMAT.md)
- [Import and export guide](docs/IMPORT_EXPORT.md)
- [Backup and restore guide](docs/BACKUP_RESTORE.md)
- [AI input/result contracts and trust boundaries](docs/AI_DATA_CONTRACT.md)
- [Validated example files](docs/examples/)

## Storage Safety

Tickets and preferences use the validated, versioned `it-helpdesk:state` record. Existing `it-helpdesk:tickets` records are migrated after a verified raw backup, and the original legacy key is retained. Original ticket references continue to work; UUIDs provide internal identities.

Invalid or unsupported data is not overwritten automatically. A visible recovery notice offers retry, downloading the original record as a recovery text file, or explicitly starting again after a verified backup. Failed writes leave the previous state and form input intact. Other-tab changes are detected and require reloading current data.

Data belongs to the current browser profile and origin, including the port. A different port does not share the same LocalStorage. This is not a shared database or a backup service.

Protected Phase 3 operations create and verify a recovery copy, check for stale data, validate the complete candidate state and verify the persisted result before reporting success. Failed writes do not publish the candidate to the UI. LocalStorage has no database transaction or cross-tab locking primitive; conflict detection reduces risk but cannot guarantee serializable concurrent writes. Recovery copies consume quota and are not automatically purged. Download a verified full backup regularly and before browser maintenance.

## Languages and Formatting

The visible language selector lists English, العربية, Русский and Français. Language selection uses the first available match in this order:

1. A supported preference saved under `it-helpdesk:language`.
2. The first supported entry in `navigator.languages` (or `navigator.language` when that list is empty).
3. English (`en`), the fallback.

Regional tags such as `fr-CA` and `ar-EG` resolve to their supported base language. Automatic detection does not create a saved preference. Explicit selection saves the language separately from ticket data and synchronizes other open tabs. If storage is blocked, the language still works for the session and a translated warning explains that it was not saved.

Arabic sets the document to RTL, mirrors directional navigation and isolates mixed-script ticket content. Interface labels are translated; user-written ticket content, custom labels, organization/workspace names and historical demo records remain exactly as stored. Switching languages does not rewrite `it-helpdesk:state` or alter category/status/priority IDs. Newly generated demo tickets use the selected language only when demo creation or reset is explicitly requested.

Dates use locale-aware Gregorian formatting in **UTC with a 24-hour clock**, independent of the computer's timezone. Arabic interface numbers and dates use Western digits (0-9); stored ISO timestamps remain unchanged.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run build:demo
npm run test:e2e
npm run test:e2e:demo
npm audit --cache .npm-cache
```

Browser tests use Microsoft Edge: the Phase 1 regression suite, all four languages on desktop/mobile in both themes, and dedicated preference/fallback/storage/timezone cases. Install Edge before running them, or set `PLAYWRIGHT_CHANNEL` to an installed supported browser channel. Playwright starts an isolated test server when necessary and reuses an existing local server on port 5186 outside CI. Screenshots, traces and the HTML report are written to ignored `test-results/` and `playwright-report/` directories.

For `test:e2e:demo`, build with `npm run build:demo` first. The separate public-demo suite uses only a Vite preview server, not the AI backend, and covers 32 locale/viewport/theme cases including working-storage preservation, zero API requests, simulated analysis, reset, and downloaded backup/export contents. Set `PLAYWRIGHT_PUBLIC_DEMO_BASE_URL` to an already-running preview URL to skip its automatic server startup. This suite is prepared but **has not been run on the 8 GB laptop** because only about 1.2 GB RAM was free during this review; its execution on a suitable runner is a release gate. The previous 72/72 cloud browser result belongs to an earlier normal build, not this public-demo candidate.

To test the production bundle rather than the development server, run `npm run build`, start `npm run preview -- --host 127.0.0.1 --port 5187 --strictPort`, then set `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5187` before running browser tests. When this variable is present, Playwright uses that server and does not start its own. On PowerShell use `$env:PLAYWRIGHT_BASE_URL = 'http://127.0.0.1:5187'`.

In a restricted Windows environment, start the fixed-port review server before `npm run test:e2e`; this avoids relying on process-tree termination permissions during Playwright's server teardown. Generated test output and the npm cache are excluded from Vite's watcher and HTML entry scan.

See [the Phase 1 report](docs/PHASE1.md) for the original architecture and migration work, [the Phase 2 report](docs/PHASE2.md) for localization and [the Phase 3 report](docs/PHASE3.md) for dashboard data-management changes. Phase 1/2 reports are retained as historical records; the current Arabic display-digit policy above supersedes the older Phase 2 description.

## Scope

The dashboard still has no shared ticket database, authentication, automatic replies or MCP server. Real Ollama retrieval and n8n integration were verified only with fictional data on an isolated cloud runner, not on this laptop or the public Vercel site. The n8n workflow has no ticket-write or notification actions. Phase 3 result examples remain hand-authored contract fixtures. The AI analysis and knowledge API are local-only until a separately secured deployment is approved. LocalStorage, local knowledge files and downloaded backups are not encrypted. Priority assignment and RAG answer grounding remain open quality limitations. The [Phase 5 review](docs/AI_PHASE5.md) lists security gates; [cloud verification](docs/CLOUD_VERIFICATION.md) records the later integration results. A [LinkedIn-ready project description](docs/LINKEDIN_PROJECT.md) is available separately.

## Licensing

The project's license has not been changed. No root project license file was present during this review; the owner must make an explicit licensing decision before commercial distribution. See [Phase 3 dependency notices](docs/THIRD_PARTY_PHASE3.md) and retain all applicable dependency notices when redistributing. This is a dependency inventory, not a legal certification of the complete product.
