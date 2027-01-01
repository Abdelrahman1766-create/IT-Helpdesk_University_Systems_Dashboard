# Public Vercel demo: release readiness

## Decision

**Candidate prepared locally; not deployed.** The new public-demo build is a static, fictional-data portfolio experience, not a production helpdesk or hosted AI service. Do not enter real customer information. The existing Vercel site remains on its previous build until an owner-approved release. No commit, push, deployment, production-setting change, or Skill-package edit was made in this pass.

## Build and routing

- `npm run build:demo` runs TypeScript checks and `vite build --mode public-demo`; normal `npm run build` and `npm run dev` remain unchanged. `dist/` is the output and is ignored by Git.
- `vercel.json` now selects the public-demo build command and retains the `/(.*)` to `/index.html` SPA rewrite. This matches [Vercel's Vite SPA guidance](https://vercel.com/docs/frameworks/frontend/vite), and file-based `buildCommand` is supported by [Vercel static configuration](https://vercel.com/docs/project-configuration/vercel-json). `git.deploymentEnabled` remains `false`, per [Vercel's Git configuration](https://vercel.com/docs/project-configuration/git-configuration); a push alone should not deploy this project.
- The existing `-alpha.vercel.app` site previously returned a different entry asset from the local build and `/api/ai/health` returned HTML rather than an API response. It was not changed or reverified as this candidate. Another previously mentioned domain could not be tied to the project from this checkout.
- The checkout has no `.vercel/project.json` link or verified Vercel account settings. A read-only `git ls-remote` attempt during this pass failed because the local Git transport had no credentials; the local tracking ref was `eefc09cb090575759d5308e37da08f3d23247256`. Remote synchronization and exact project identity remain owner-side checks.

## Public data and network boundary

- On first visit, the public build seeds 20 bundled fictional IT Services tickets in the selected language. It stores only demo records in `sessionStorage` at `it-helpdesk:public-demo:v1`; the normal `it-helpdesk:state` and legacy LocalStorage ticket keys are not read or written. An invalid public state with live tickets is rejected instead of displayed. A separate public backup-key namespace is used for internal recovery copies.
- Working-data switch, workspace configuration, import/restore, AI export, knowledge management, and monitoring are hidden or redirected in the public build. Ticket export and full backup derive from the active demo-only state; demo reset is confirmed and leaves working LocalStorage untouched. Language and theme preferences still use separate LocalStorage keys.
- Frontend API calls are centralized behind `requestApi`, which rejects all calls in the public build. The public Analyze action returns a localized, low-confidence, clearly **simulated** example with no automatic ticket changes or sent response. It does not retrieve knowledge or call Ollama, Gemini, n8n, or a backend. The old normal build continues to use its optional local API and working-data flow.
- Browser storage is not encrypted or authenticated. Same-origin scripts and anyone using the browser profile can access their own browser data; sessionStorage is scoped to a tab session, not a secure tenant. Visitors may enter arbitrary text locally and downloaded files may contain that text. The fictional guarantee applies to bundled starter data, not to subsequent visitor input. Do not use the public origin for private tickets.

## Secrets and settings

- The public static frontend needs **no environment variables**. Keep `GEMINI_API_KEY`, n8n credentials, Ollama configuration and private knowledge files out of Vercel frontend settings. Never put secrets in `VITE_` variables because Vite exposes them to browser bundles.
- The local Node service binds to loopback and lacks public authentication, tenant authorization and abuse controls. It must not be exposed through Vercel rewrites or functions as-is. The public build contains no hosted AI service.
- Source inspection found no frontend reads of server environment variables; a targeted `dist/assets` scan found no matches for the checked Gemini/n8n credential names or common token patterns. This is a limited scan, not proof about inaccessible Vercel settings or arbitrary user input. The existing `.env.example` contains placeholders only; `.env*`, `dist/`, `.local/`, and test artifacts are ignored.

## Verification in this pass

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed. |
| `npm run lint` | Passed. |
| `npm test` | 217/217 passed in 15 files, including eight new public-boundary cases. |
| `npm run build` | Passed for the normal development/working build. |
| `npm run build:demo` | Passed for the public-demo candidate. |
| `npm audit --omit=dev --audit-level=moderate --cache .npm-cache` | Passed; zero reported production dependency vulnerabilities at check time. Audit data may change. |
| `npm run test:e2e:demo -- --list` | Passed; 32 cases registered for four languages, desktop/mobile, light/dark. |
| Local static preview | The public build served HTTP 200 SPA HTML for `/`, `/dashboard`, `/tickets`, `/tickets/new`, `/tickets/example`, `/settings`, `/data`, `/knowledge`, `/monitoring`, and `/tour`. This is not a browser-interaction test or a Vercel deployment test. |
| Public-demo browser execution | **Not run**: approximately 1.2 GB RAM was free on the 8 GB laptop. No Edge, Ollama or n8n process was started. |
| Secret-pattern scan of public bundle | No matches for checked credential patterns. |
| Historical cloud run #4 | 72/72 browser cases passed with simulated API responses; real n8n and Ollama integration passed on the earlier normal build. This does **not** certify the new public-demo build. |

The new browser suite tests direct routes, RTL/theme/overflow, simulated analysis without `/api/*` requests, preservation of a preexisting working record, confirmed reset, and downloaded backup/export contents. It must run on a runner with adequate memory before promotion. The older fallback regressions in `tests/e2e/automation.spec.ts` and `tests/e2e/knowledge.spec.ts` are also still pending browser execution.

## Owner approval gates

1. Run `npm ci`, `npm run build:demo`, and `npm run test:e2e:demo` on a suitable runner; run the normal `npm run test:e2e` suite with its separate simulated backend to verify unchanged development mode. Review browser traces/screenshots, including Arabic RTL and French desktop.
2. In the **existing** Vercel project, confirm project/domain identity, root directory, Node version, install command, `buildCommand`, `dist/` output, environment-variable **names only**, deployment protection and absence of an `/api/*` proxy. Do not copy secret values into reports.
3. After explicit approval, create a preview of the intended commit on that same project. Confirm the preview was built in `public-demo` mode, check its entry asset against the tested candidate, test direct route refresh and verify no `/api/*` requests from the browser.
4. Review the preview before any production promotion. The current live site must not be described as having the new isolation boundary until its deployed commit and assets are verified.

Remaining product limitations: no authenticated multi-user ticket service, no encrypted browser storage, no hosted AI/n8n/RAG/monitoring, and unverified answer grounding and priority assignment quality in historical real-model evaluations.
