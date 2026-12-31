# AI Ticket Intelligence: Phase 1

## Architecture and data flow

1. A user opens one ticket and chooses **Analyze with AI**. The client projects that ticket through the existing Phase 3 `createTicketExchange` and `createAiInput` functions with `excludePersonal: true` and `includeNotes: false`.
2. Vite proxies `/api/ai/analyze` to the loopback Node/TypeScript service. The server validates the checked-in JSON Schema 2020-12 input, the Phase 3 runtime guard, one-ticket scope and privacy flags. It rejects oversized bodies and foreign browser origins. Neither process writes analysis data to LocalStorage.
3. The server selects exactly one configured provider: `demo`, `ollama` or `gemini`. Demo is deterministic and labeled simulated; Ollama uses the local chat API with a JSON schema; Gemini uses a server-side API key and a structured JSON response. Provider failure is an error, never a fallback to simulation.
4. The service parses and validates the model's structured output and ensures category IDs belong to the supplied catalog. The stored category is omitted only from the model's prompt data to avoid anchoring; the validated API input and ticket remain unchanged. After validation, category suggestions with model-reported confidence below 0.7 are withheld. Priority and prose are not altered by this gate. The browser validates the returned envelope again. It renders all free text as React text, not HTML or Markdown.
5. The operator reviews the output. Only checked priority/category suggestions can be applied, after a separate approval checkbox. A stale ticket/revision disables application. Solutions and draft replies are neither persisted nor sent.

The separate response kind is `helpdesk-ai-ticket-analysis`, schema version 1. Its `analysis` object requires `summary`, `suggestedSolution`, `suggestedResponse`, `explanation`, `confidence` and `humanReviewRequired: true`; `suggestedPriority` and `suggestedCategory` are optional. The existing Phase 3 `helpdesk-ai-results` v1 schema is unchanged, so exports and Skill data contracts remain compatible.

## Security and privacy decisions

- Provider credentials are read from server environment variables only. The client bundle contains no API key.
- The service binds to loopback and accepts the configured browser origin (`AI_ALLOWED_ORIGIN`, default `http://127.0.0.1:5186`). It is **not** a public, authenticated API. A future online deployment needs user authentication, authorization, rate limiting, provider budget controls and abuse monitoring before exposing the route.
- Ticket title, description and custom catalog labels are untrusted. They are placed in a data message, separate from the trusted task policy. No tools, URL fetching or code execution are available to the model. This reduces, but does not eliminate, prompt-injection risk.
- Free text can retain personal data even after structured fields are removed. A user must decide whether to use the online Gemini provider. Do not send sensitive live tickets to an external provider without organizational approval.
- The response is a suggestion, not a resolution, sent message or calibrated probability. Human review remains mandatory.

## Run and verify

See the README for the two local processes and provider settings. `AI_PROVIDER=demo` is the default. Ollama requires an installed local model. Gemini requires `GEMINI_API_KEY` on the server. No provider keys are needed for tests.

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run test:e2e -- --grep 'AI demo analysis|AI analysis shows'`. Unit tests use fictional tickets and mocked provider responses; browser tests use the local simulated service. Real Ollama/Gemini calls are not part of automated tests and model quality is not certified.

## Local verification, 2026-12-29

- `npm run typecheck`: passed, including separate backend TypeScript checks.
- `npm run lint`: passed.
- `npm test`: 170 passed. These include JSON Schema and runtime input validation, HTTP boundary checks, simulated results in all four languages, mocked Ollama/Gemini responses, provider errors, and a malicious-instruction fixture.
- `npm run build`: passed. No backend code or provider key is bundled into the browser application.
- `npm run test:e2e`: 249 passed with the repository's single-worker Playwright setting. This covers all four languages, desktop/mobile, both themes, data-management regressions, explicit AI approval and retryable errors. A two-worker attempt was abandoned after unrelated Windows runner failures; the complete single-worker run passed.
- After the final UI and server changes, the 32 AI-specific browser cases passed again across every language, screen size and theme.
- Visual spot-check: Arabic mobile/dark AI panel had RTL direction and no document-width overflow. The local screenshot is in ignored `test-results/ai-ar-mobile-dark.png`.
- Real local Ollama: Ollama 0.40.26 was run on an 8 GB RAM Windows machine. A fictional Phase 3 input produced a schema-valid `mode: ollama` response with `qwen3:0.6b` in about 8 seconds after disabling extended thinking and clarifying the 0–1 confidence scale. One earlier output used `confidence: 100` and was correctly rejected with HTTP 502, with no ticket mutation. The 0.6B model gave weak Arabic output despite valid JSON. We then downloaded `qwen3:1.7b` (1.4 GB); it produced schema-valid summaries in the requested Arabic, English, Russian and French, taking 17–39 seconds on this machine. A real Arabic mobile/dark browser run displayed the Ollama provider label, preserved LocalStorage byte-for-byte, kept RTL and had no horizontal overflow (`test-results/ai-ar-ollama-mobile-dark.png`). These are functional smoke tests, not a quality evaluation; several phrases still need human editing.
- Real Gemini: not run, because no user-owned API key was provided. The request shape, server-only key header, category validation and failure handling were exercised with mocked provider responses only.

## Classification evaluation, 2026-12-30

The reproducible fictional fixture in `tests/manual/compare-ollama.ts` contains hardware, software and network tickets in each of the four supported languages, plus one English ticket with insufficient diagnostic information. Each explicit ticket deliberately carries a stale `account` category. The expected labels were fixed before the prompt change. Both runs used the installed `qwen3:1.7b` through the real Ollama service, the same input records, JSON schema, temperature, and 60-second timeout. The script runs cases serially, unloads the model between cases, and saves ignored artifacts under `test-results/`. The baseline command was run before changing the service prompt; running it again on current code would measure the current prompt, not reconstruct the original. To measure the current implementation, run `npx tsx tests/manual/compare-ollama.ts after`. It never writes workspace tickets.

| Run | Correct explicit categories | Appropriate abstention | Schema-valid / human review | Mean response time |
| --- | ---: | ---: | ---: | ---: |
| Original prompt | 10/12 (83.3%) | 0/1 | 13/13 | 29.8 s |
| Definitions and examples only | 9/12 (75.0%) | 0/1 | 13/13 | 30.0 s |
| Final prompt, category omitted from model context, confidence gate | 11/12 (91.7%) | 1/1 | 13/13 | 25.9 s |

Final explicit results by language: English 3/3, Arabic 3/3, Russian 3/3, French 2/3. The French webcam case was labeled `software` at confidence 0.7 even though the fixture's cross-device evidence points to hardware. In an ungated repeat of the final prompt it was labeled `hardware`, showing run-to-run variance. The ambiguous ticket was assigned a category without the gate; with a reported confidence of 0.6 its category was withheld. The gate does not invent an alternative label and leaves human approval mandatory.

The review panel now explicitly says in the selected language when no category is suggested. Final regression checks passed: `npm run typecheck`, `npm run lint`, `npm test` (172 tests), `npm run build`, and `npm run test:e2e -- tests/e2e/ai.spec.ts` (48 browser cases). The browser cases cover approval, service errors and abstention across four languages, desktop/mobile and light/dark themes, including unchanged LocalStorage. The complete non-AI browser suite was not rerun for this classification-only change.

This is a small, single-run, fictional benchmark, not a calibrated accuracy estimate. Model-reported confidence is not statistically calibrated; it can withhold useful categories or let an incorrect high-confidence category through. Explanations in Arabic, Russian and French can be awkward or contradict ticket details even when the category ID is correct. Timings vary with CPU and memory load, so the lower final mean does not establish a speedup. More diverse tickets, repeated seeded runs, blinded human labels and explanation-fidelity checks are needed before operational use. The 4B model was neither loaded nor downloaded for this evaluation; the configured fallback remains `qwen3:1.7b`.

No deployment, commit, push or live-site change was made during this phase. The existing Phase 3 input/results files and the marketplace Skill package were not changed.

## Future integration boundaries

An n8n webhook would belong after a separately authenticated, approved ticket action, not inside the model call. A RAG layer would add vetted, cited knowledge to the server's analysis context without granting ticket text tool authority. MCP tools would require explicit permissions and separate execution policy; this phase exposes no model tools. None of these integrations, or a public multi-user backend, is implemented here.

## Interview explanation

This phase adds a thin, stateless AI boundary to a browser-local React application. It reuses the already-versioned export contract, validates both incoming and outgoing JSON, keeps provider logic on the server, separates a no-key simulated mode from actual inference, and makes data changes opt-in. The provider call is deliberately isolated from ticket persistence, leaving a clear place for future authenticated workflows, retrieval or tool integrations without implementing those phases yet.
