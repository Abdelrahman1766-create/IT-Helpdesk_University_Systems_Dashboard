# AI roadmap Phase 2: local n8n automation

## Status

The dashboard, backend webhook bridge, importable n8n workflow, and automated tests are implemented locally. A real n8n process was **not started or end-to-end verified** on this laptop. Before installation, Windows reported 7.77 GB total RAM and about 1.1 GB free. Docker Desktop was installed but stopped. An attempt to install the supported n8n 2.50.22 npm package into ignored `.local/n8n` was stopped when free RAM fell to about 0.2 GB; the incomplete install was removed after verifying its workspace path. Do not treat the mock-webhook test as proof that the imported workflow runs in n8n.

## Data flow

1. A newly created **live** ticket is committed to browser LocalStorage first. A failed automation request never rolls back, modifies, or deletes that ticket. Demo tickets and bulk imports do not emit an event.
2. The browser builds the same Phase 3 v1 AI input used by manual analysis. It includes one ticket, its neutral category IDs, the selected output language, and `excludePersonal: true` / `includeNotes: false`. Requester name and notes are excluded. Free-text title, description, department and catalog labels may still contain personal information.
3. `POST /api/automation/tickets` on the loopback Node service validates the versioned schema and requires `dataset: live` and a user-origin ticket. In normal use it requires `AI_PROVIDER=ollama`. A local verification run can instead use `AI_PROVIDER=demo` **only** with the explicit server-side `AUTOMATION_ALLOW_SIMULATED=1` opt-in. The service creates a ticket-ID idempotency entry and appends a metadata-only execution record to ignored `.local/automation/executions.jsonl`.
4. The service posts that input to the local n8n production webhook at `http://127.0.0.1:5678/webhook/helpdesk-ticket-created`. The imported workflow has only Webhook -> HTTP Request -> Respond to Webhook. The HTTP Request calls the existing `/api/ai/analyze` endpoint, which uses Ollama and validates structured JSON.
5. The backend validates n8n's response again, including allowed category IDs, the configured provider mode and `humanReviewRequired: true`. Ticket details poll `GET /api/automation/tickets/{id}` and display the result in the existing review panel. Simulated results are visibly labeled as examples, not inference. Only a human can select priority/category changes and check the approval box before applying them. Response text remains a draft; no notification is sent.

The backend records processing, completion and failure states without ticket text. Duplicate submissions of the same ticket ID and content return the existing job rather than executing n8n again. A different payload under the same ID is rejected. Only failed jobs can be retried through `POST /api/automation/tickets/{id}/retry`; there is no automatic retry loop that could create duplicate side effects.

## Local setup, when resources permit

Official n8n documentation says npm installations remain available for n8n 2.x with Node.js 20.19 through 24.x; n8n 3.x uses Docker. This project pins the local npm route to 2.50.22 to avoid Docker Desktop overhead on this 8 GB machine. Node 24.11.1 is installed. No n8n dependency is added to the dashboard's `package.json` or production bundle.

1. Close memory-heavy applications and check available RAM. The startup script requires **at least 3 GB free RAM and 5 GB free disk on C:** before installation and checks RAM again before startup. This is a conservative local guard, not an official n8n minimum. Do not run Ollama inference if memory becomes critically low.
2. In PowerShell, run `./automation/start-n8n.ps1`. It installs n8n 2.50.22 under ignored `.local/n8n` only if absent, stores n8n's database/key under ignored `.local/n8n-user`, binds the editor/webhook to `127.0.0.1:5678`, disables telemetry and execution-data retention, and starts n8n in the current terminal. Do not publish the n8n port or enable a tunnel.
3. Open `http://127.0.0.1:5678`, complete local owner setup, import `automation/n8n/helpdesk-ticket-created.json`, inspect the three nodes, then **publish/activate** the workflow. The production webhook path must be `/webhook/helpdesk-ticket-created`; the `/webhook-test/` URL only works while listening for a test event.
4. Start the existing backend in a second terminal with `$env:AI_PROVIDER='ollama'; $env:OLLAMA_MODEL='qwen3:1.7b'; npm run ai:start`. Ollama must already be listening on `127.0.0.1:11434`, and `/api/ai/health` on port 8787 must report `mode: ollama`.
5. Start Vite with `npm run dev -- --host 127.0.0.1 --port 5186 --strictPort`. Create a live ticket, open it, review the automatic suggestion, then select and approve any proposed change. Create a demo ticket and confirm no automation job is submitted. The default local webhook URL can be changed through `AUTOMATION_WEBHOOK_URL`, but the backend accepts only `http://127.0.0.1` targets.

For a **memory-efficient workflow verification without Ollama**, keep Ollama stopped and use `$env:AI_PROVIDER='demo'; $env:AUTOMATION_ALLOW_SIMULATED='1'; npm run ai:start` in step 4. Keep n8n bound to loopback and publish the same workflow. The analysis returned through n8n must have `mode: demo` and remain explicitly labeled simulated in the review panel. The opt-in is server-side only; remove `AUTOMATION_ALLOW_SIMULATED` and restart the backend before a real Ollama run. The ordinary demo workspace still never emits automation jobs. This checks transport and human review, **not** real model quality or classification accuracy.

The n8n setup uses [the official npm installation guidance](https://docs.n8n.io/deploy/host-n8n/install-options/install-with-npm.md), [Webhook behavior](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook.md), and [execution-data settings](https://docs.n8n.io/deploy/host-n8n/configure-n8n/scaling/manage-execution-data.md). Re-check those requirements before upgrading n8n. The imported workflow was statically checked and its bridge was tested with a mock webhook, but import/activation and a real n8n execution remain to be verified.

## Failure, privacy and limits

- If n8n, the backend, or Ollama is offline, the live ticket remains saved. The details panel offers explicit start/retry. The backend uses a 90-second webhook timeout; the existing Ollama analysis uses 60 seconds. Invalid or provider-mismatched workflow responses are rejected. Simulated responses are accepted only with the explicit local `AUTOMATION_ALLOW_SIMULATED=1` opt-in and remain subject to human approval.
- The execution log contains only ticket UUID, source timestamp, SHA-256 fingerprint, status, attempts, error code and log time. It does not contain requester names, ticket free text, model output or API keys. The n8n process is configured not to retain successful, failed or manual execution payloads, though local owner setup and workflow configuration remain in n8n's ignored local database.
- Results are held in backend memory. After a backend restart, a completed ticket remains marked completed for duplicate protection, but its result is no longer available; use the manual Analyze with AI action for a fresh result. An interrupted execution becomes retryable. Exactly-once execution across crashes or network timeouts is **not guaranteed**; duplicate inference is possible, but n8n has no write or notification node.
- The loopback API and n8n webhook are local-development components without user authentication, authorization, rate limiting, or multi-user isolation. Do not expose them on a network or deploy them as-is. The dashboard's LocalStorage remains the only ticket source of truth.
- Notifications are not implemented. A suggested customer response is a draft that is never sent. Any future notification step needs a separate authenticated, human-approved action and its own idempotency policy.

## Verification

The backend unit suite covers versioned input validation, demo rejection, duplicate submission, restart metadata, failure/retry, invalid responses, origin checks and the read-only workflow shape. Browser tests use mocked webhook results to cover live creation, privacy-reduced payloads, review approval, demo isolation and retry in four languages, desktop/mobile and light/dark mode. These do not replace a real n8n import/execution test.

Checks run on 2026-12-30:

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | 178 passed in 8 files after the simulated-provider opt-in test |
| `npm run test:e2e -- tests/e2e/ai.spec.ts tests/e2e/automation.spec.ts tests/e2e/workspace.spec.ts` | 112 passed across 16 locale/viewport/theme projects |
| `npm run build` | Passed |
| `git diff --check` | Passed; Git reported only working-copy LF-to-CRLF notices |
| PowerShell startup script parse and low-memory guard | Passed; startup refused below 3 GB free RAM |
| Real n8n import, activation and Ollama-backed webhook execution | Not run: insufficient free RAM (about 0.72 GB during browser tests) |
| `npm run test:e2e -- tests/e2e/automation.spec.ts --project=en-desktop-light` | 3 passed against the existing local Vite server, including simulated-result labeling and approval gating |
| `npm run test:e2e -- tests/e2e/automation.spec.ts -g 'simulated workflow output'` | 16 passed across four languages, desktop/mobile and light/dark mode |

Follow-up verification on 2026-12-30: Ollama had no model loaded and its two processes were stopped temporarily. Free RAM was about 0.85 GB before and 0.8 GB immediately after stopping it, later rising to about 1.8 GB after temporary development services were stopped. This remains below the 3 GB guard. No n8n package, database or listener was present. A real n8n webhook test was therefore **not attempted**. The startup script's syntax check passed, and its low-memory guard refused startup at 1.76 GB RAM and 7.23 GB free disk without creating an n8n installation. The script now rechecks RAM after installation as well as before it.

With `AI_PROVIDER=demo` and `AUTOMATION_ALLOW_SIMULATED=1`, the actual loopback backend returned `mode: demo` and `humanReviewRequired: true` from `/api/ai/analyze`. A fictional live input sent to `/api/automation/tickets` entered `processing`; because n8n was offline, it became `failed` with `workflow_unavailable`. Resubmitting the identical input left the attempt count at 1. An explicit retry raised it to 2 and failed as expected while n8n remained offline. The ignored verification log had four entries (`processing, failed, processing, failed`), with no ticket title or description. These results verify backend HTTP, duplicate handling, retry and metadata logging against an **unavailable** webhook, not delivery through n8n. The browser test verifies simulated-result labeling, unchanged ticket data and approval gating with a **mocked** webhook response. Actual n8n execution, successful end-to-end recommendation delivery, and Ollama inference remain unverified until free RAM reaches the startup threshold.

The full existing browser suite was not rerun here; the focused browser run includes Phase 1 AI, Phase 2 automation, and workspace regression coverage. Once at least 3 GB RAM is free, run the startup procedure above and verify one live ticket and one demo ticket against a real local n8n instance. Do not treat this phase as live-integrated until that check passes.
