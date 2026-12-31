# AI roadmap Phase 4: local monitoring and evaluation

## Scope and architecture

This phase adds a local `/monitoring` dashboard and an aggregate-only `MonitoringService`. The local AI server records **validated** `/api/ai/analyze` attempts after provider selection. The existing n8n workflow calls that endpoint, so a future completed workflow analysis also reaches the same counters; a job that fails before it calls the AI endpoint is **not** an AI request here. No ticket, response, API key, prompt, source excerpt, model output or requester information is passed to the metrics service. Neither ticket format nor Phase 1-3 AI input/results contracts changed. The Agensi Skill package is untouched.

`GET /api/monitoring` returns a versioned aggregate snapshot. `POST /api/monitoring/feedback` accepts only a random UUID, dataset, provider, explicit decision and two correction booleans. A bounded list of 1,000 UUIDs makes immediate retries idempotent. The API inherits the loopback binding, same-origin check, JSON content-type and 64 KiB body limit. Data is atomically saved in ignored `.local/monitoring/summary.json` (or `AI_MONITORING_PATH`). A malformed store returns 503 and is not overwritten. A narrowly guarded reader upgrades an earlier local aggregate that lacks per-provider feedback **only when its provider attribution is unambiguous**; it does not rewrite the old file on read. Metrics storage failure never turns a valid AI analysis into a failed analysis. An offline feedback submission remains retryable in the open review panel, with the same event ID; it does not undo a saved ticket edit.

Working and demo datasets are separate. Provider counters, success/failure/duration totals, and human feedback are separate for Mock, Ollama and Gemini. Mock is **simulated** and cannot be interpreted as model quality. Dashboard totals aggregate the selected dataset across providers; the provider breakdown shows which attempts and reviews were simulated versus real. There is no cross-dataset total. The interface supports English, Arabic, Russian and French with RTL Arabic, Western display digits in Arabic, both themes and desktop/mobile layouts. Existing ticket text and LocalStorage values remain unchanged.

## Metric definitions

| Metric | Definition |
| --- | --- |
| Requests | Valid input attempts at `/api/ai/analyze`; malformed input is excluded. Network requests that never reach this server are not counted. |
| Success / failure | A schema-valid returned analysis versus a provider/validation failure after a valid input. A user retry is another attempt. |
| Average response / error rate | Sum of bounded server durations divided by attempts; failed attempts are included. Failure count divided by attempts. Zero when no attempts exist. |
| Provider usage | Attempts routed to Mock (`demo`), Ollama or Gemini. Each provider also has separate successes, failures and durations. |
| Accepted / rejected | Explicit operator action in the recommendation panel. Accepted is recorded only after a ticket edit succeeds; rejected leaves the ticket unchanged. No-action reviews are neither. |
| Acceptance rate | Accepted divided by accepted plus rejected; shown as unavailable when no review events exist. This is not a quality score. |
| Corrections | Accepted recommendations for which the operator selected a different category and/or priority than the AI suggestion. This is not a ground-truth accuracy measure. |
| Sources available / no match / unavailable | Successful **live Ollama** analyses with attached retrieval sources, zero matching sources, or knowledge-store failure. Mock and Gemini are not applicable. Sources are retrieved context, not verified citations. |
| Category withheld | Successful analyses that omit a category suggestion. This may indicate insufficient evidence or low confidence, not necessarily a missing knowledge article. |

## Fictional evaluation

`tests/fixtures/ai-evaluation.json` contains eight fictional, labeled tickets: two each in English, Arabic, Russian and French, covering hardware, software, network and deliberate category abstentions. `scoreEvaluation()` measures exact category match, exact priority match and correctly withheld category counts. Unit tests check the scoring arithmetic using deliberately supplied predictions; the 8/8 perfect-prediction test is **a scorer test, not a model result**. Priority labels are human judgments for this small fixture, not a production policy or authoritative ground truth.

`npm run ai:evaluate` runs one case at a time against real Ollama only, without writing tickets or monitoring totals. It requires `AI_PROVIDER=ollama` and at least 3 GiB free system RAM before starting and before every case. It prints per-case latency/category and an aggregate score, but not ticket descriptions. Do not start n8n simultaneously on this laptop. Stop if memory pressure or system instability appears. The script does not monitor CPU continuously and does not prove that the model used a retrieved source; it is a classification baseline, not a full RAG-grounding evaluation. A larger blinded, independently labeled dataset and human inspection of source relevance and answer faithfulness are required before claiming RAG accuracy.

## Privacy and limitations

- The monitoring file contains only counters and random event UUIDs, not raw tickets or API credentials. Free-text tickets **do** still reach the selected AI provider under the existing Phase 1 rules; monitor privacy does not make Gemini input anonymous.
- The feedback endpoint is a local, unauthenticated prototype. It validates payload shape and deduplicates recent event IDs but cannot prove the reporter reviewed a specific model result. The UUID window is bounded, so replay after eviction could count twice. The service is not safe for a public multi-user deployment.
- The frontend does not queue feedback across a page close or browser restart. A failed submission can be retried while the panel remains open; otherwise that metric may be missed even though the ticket change succeeded.
- Metrics are per local server file, not per browser user, organization or authenticated tenant. The demo dataset is separated but all workspaces using the same local server share the `live` aggregate. Deleting browser tickets does not delete aggregate metrics. Browser backups do not include the monitoring file.
- Counters are cumulative since the local monitoring file was created; there is no time window, historical trend, retention control or in-app reset. Running demo browser tests against the normal local backend can populate **demo** counters with fictional test activity without affecting live counters.
- The dashboard's aggregate retrieval outcomes show availability, not relevance or answer faithfulness. A source may be present but wrong. There is no online production monitoring, alerting, tracing, PII classifier, or public deployment.
- The pending **real n8n** integration verification from Phase 2 and **real Ollama RAG** verification from Phase 3 remain pending. No new heavy model or service was installed.

## Verification on 2026-12-30

| Check | Actual result |
| --- | --- |
| `npm run typecheck` | Passed (client, test and server TypeScript projects) after final code edits. |
| `npm run lint` | Passed after final code edits. |
| `npm test` | 190 tests passed in 11 files after final aggregate migration; includes monitoring persistence, privacy/validation, HTTP, scoring and existing regressions. |
| `npm run build` | Passed; 2,373 modules transformed. |
| `npm run test:e2e -- monitoring.spec.ts --reporter=list` with a fixed local demo backend and Vite server | 32/32 passed: two tests × four languages × desktop/mobile × light/dark. The tests check dataset separation, RTL, no horizontal overflow, preserved ticket storage, screenshots, explicit priority correction, rejection and metadata-only feedback. Monitoring GET and feedback POST are mocked in browser tests; server endpoints have unit HTTP coverage. |
| `npm run test:e2e -- ai.spec.ts --project=en-desktop-light --project=ar-mobile-dark --reporter=list` | 6/6 existing AI review regressions passed with the local demo backend. |
| Initial two single-project browser runs with Playwright-managed web servers | Test assertions passed, but Playwright hung during Windows server teardown; those commands were interrupted. The fixed-server 32-case rerun above completed cleanly. |
| First full 32-case attempt | Stopped after two snapshot-test failures: the mocked fixture omitted the new per-provider feedback count while supplying an aggregate count. Fixture corrected; the complete 32-case rerun passed. |
| Restarted local `GET /api/monitoring` | Returned schema v1 with 42 **demo/Mock** analysis attempts, 2 demo acceptance events and zero live attempts. These are local test artifacts, **not real inference metrics**. The pre-final aggregate was read and attributed without overwriting its file. |
| `$env:AI_PROVIDER='ollama'; npm run ai:evaluate` | **Stopped before any inference** at 1.77 GiB free RAM (3 GiB required). No real classification accuracy, model latency or RAG answer accuracy was measured. |
| Real n8n workflow and live Gemini | Not run. Mock/unit coverage is not live-provider verification. |

Screenshots are local, generated under `test-results/monitoring-*/monitoring.png` and ignored by Git. The Arabic mobile dark and French desktop light screenshots were visually inspected: RTL, Western digits, contrast and layout were intact. Production configuration, ticket data and the existing Agensi Skill were not changed; nothing was committed, pushed or deployed.
