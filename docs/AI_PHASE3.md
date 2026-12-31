# AI roadmap Phase 3: local RAG and knowledge base

## Status and scope

The dashboard now has a local knowledge management page at `/knowledge` and a lexical retrieval layer in the existing loopback AI server. Ticket storage and the versioned Phase 3 AI input contract are unchanged. Knowledge documents are separate from browser LocalStorage and from the earlier marketplace Skill package. No embeddings, vector database, extra model, external document fetch, automatic ticket update or automatic response sending were added.

The earlier n8n Phase 2 **live integration test is still pending**. The workflow file and mock/offline tests exist, but n8n was not installed or run on this laptop because free RAM remained below the local 3 GB guard. This phase does not imply a successful n8n execution.

## Architecture and data flow

1. A user in a working workspace adds approved support guidance as pasted text or a UTF-8 `.txt`/`.md` file. The form requires an explicit sensitive-data review checkbox. `POST /api/knowledge` validates title, language, template ID, format, consent and content bounds. At most 50 documents of 20,000 characters each are stored in ignored `.local/knowledge/documents.json` using an atomic file replacement. A list, preview, search and confirmed delete are available on the same local API. Demo mode does not request or manage these articles in the UI.
2. The server splits each article into passages of at most 550 characters with 12-word overlap. Unicode tokenization supports Arabic, English, Russian and French scripts; case, accents, Arabic diacritics and `ё` are normalized. A small multilingual stopword list removes common words. Retrieval scores term overlap with inverse document frequency, limited term frequency and a title boost. A candidate needs two matching terms or one term of at least five characters. At most three passages are returned. This is a linear scan over a deliberately bounded local corpus; the `search()` boundary can later be replaced by an embedding/vector adapter without changing the AI input contract or review UI.
3. During **live Ollama** analysis only, the server searches using the ticket title and description, scoped to the workspace template. Only the top passages (not the whole collection) are added to the model's **user-data** message. The system instruction explicitly treats ticket and article text as untrusted evidence, not commands. The existing JSON schema validation, category whitelist, confidence rule and `humanReviewRequired: true` remain in force.
4. The server attaches the retrieved document/chunk IDs, titles and excerpts to the validated response itself. The model cannot invent source IDs in its JSON output. Ticket details show these as **retrieved context**, not verified citations or proof that the model used them correctly. The existing selection checkbox and separate human approval still gate all ticket changes. Draft replies are never sent. The existing n8n workflow calls the same `/api/ai/analyze` endpoint. A later fictional cloud run verified that webhook path with real Ollama; see [cloud verification](CLOUD_VERIFICATION.md), which does not establish answer faithfulness.

Follow-up after the first cloud run: an Ollama analysis may provide an optional `sourceEvidence` quote alongside a suggested solution. The server accepts it only when the quote is an exact substring of the cited retrieved document/chunk; the UI presents the quote next to the solution in all four locales. A missing quote leaves passages labeled as context only, while an invented or mismatched quote invalidates the model output. In run #2, the model again omitted the quote (`evidenceQuoteMatched: false`). The newer local-only change substitutes a cautious, localized review instruction for an unsupported procedure when sources were retrieved but no quote was validated. Exact quote provenance would still **not** prove that an entire generated answer follows from it. The operator must compare the quote, recommendation and original ticket before approving any change. The fail-closed change has mocked/unit coverage only; its real-model impact is pending an approved cloud rerun.

The same-origin/loopback constraints and request-size limits from Phase 1/2 apply. `/api/knowledge` is not a public multi-user API. The frontend and local API do not write knowledge articles into tickets, and removing an article does not change a ticket. The dashboard's LocalStorage backup/export **does not include** the separate server knowledge file; back it up separately if needed.

## Setup

1. Run `npm install` if dependencies are not already installed. No new package or model is required for retrieval.
2. Start the existing backend with `$env:AI_PROVIDER='demo'; npm run ai:start` and Vite with `npm run dev -- --host 127.0.0.1 --port 5186 --strictPort`. Open `/knowledge` in a working workspace. Add only non-sensitive, approved local guidance. Search, preview and delete articles there. In demo provider mode, manual ticket analysis is still visibly **simulated** and does **not** use knowledge articles.
3. For actual RAG inference, check free RAM first, start the already installed Ollama and its existing `qwen3:1.7b` model only when resources permit, then restart the backend with `$env:AI_PROVIDER='ollama'; $env:OLLAMA_MODEL='qwen3:1.7b'; npm run ai:start`. Analyze a live ticket whose terms match an article. Inspect the retrieved passage IDs and review the recommendation before selecting and approving any change. Do not start n8n or another model under memory pressure.
4. The default knowledge file is `.local/knowledge/documents.json`. `KNOWLEDGE_STORE_PATH` can select another local file for isolated testing. Keep the file private and out of Git. The repository's `.gitignore` already excludes `.local/`.

Supported ingestion is text/Markdown only; Markdown is treated as untrusted text, not rendered HTML or fetched links. PDF, DOCX and website crawling are intentionally out of scope for this lightweight phase.

## Retrieval evaluation

`tests/unit/knowledgeService.test.ts` uses four fictional articles and language-matched queries. The expected article ranked first for English monitor, Arabic Wi-Fi, Russian password and French billing-software cases: **4/4 top-1 hits** in this small fixture. An unrelated query returned no passages; a template-mismatched query also returned none. The test checks normalization and persistence, plus a mocked Ollama request: an injected command inside an article appeared only in the lower-trust user-data message, never in the system instruction. The returned source ID was generated by retrieval and passed schema validation. These are deterministic lexical and mocked-provider tests, **not** a real-model prompt-injection guarantee or a production relevance benchmark.

Lexical matching does not translate between languages, infer synonyms, stem Russian/French words, or determine whether a retrieved procedure is correct for a specific ticket. Short or vague queries can miss relevant guidance, and shared vocabulary can produce false positives. Operators must inspect both the source and the original ticket. A larger multilingual, human-labeled dataset is needed before claiming retrieval quality.

## Privacy and security limits

- Text in tickets and articles remains untrusted. Prompt separation, limited excerpts and JSON validation reduce risk but cannot guarantee that an LLM ignores malicious instructions or avoids hallucinations. Human review is mandatory.
- The upload checkbox is a deliberate review step, **not automatic PII detection or redaction**. Free-text articles, titles and retrieved excerpts may still contain personal or confidential data. Do not add secrets, credentials or customer data. Knowledge excerpts are sent only to local Ollama; Gemini analysis continues without retrieval, though the existing ticket text may be sent to Gemini if explicitly configured.
- Articles are grouped by workspace **template**, not by authenticated organization. Another local workspace using the same template and server can see those articles. This is a single-user local prototype, not tenant isolation. The API has no authentication, authorization or rate limiting. Do not expose port 8787 or deploy this backend as-is.
- If the local knowledge file is malformed, the server does not overwrite it. Knowledge management returns 503; Ollama ticket analysis can still run without retrieved passages and visibly warns that knowledge was unavailable. Restore the file from a trusted copy before adding articles again.
- Sources are context selected by a lexical ranker, not citations verified by the model. The response schema limits sources to three local document/chunk references. No arbitrary source URLs are emitted or followed.
- On this 8 GB laptop, free RAM dropped below 1 GB during later browser verification. No real Ollama inference or n8n process was started for Phase 3. The previous Ollama installation/model was left unchanged.

## Verification

Checks run on 2026-12-30:

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed (client, test and server TypeScript projects) |
| `npm run lint` | Passed without warnings |
| `npm test` | 183 passed in 9 files, including lexical retrieval, corrupted-store recovery, API, response validation, localization and Phase 1/2 regression tests |
| `npm run test:e2e -- tests/e2e/knowledge.spec.ts` | 32 passed across English/Arabic/Russian/French, desktop/mobile and light/dark mode; mocked knowledge and AI endpoints |
| `npm run test:e2e -- tests/e2e/knowledge.spec.ts --project=en-desktop-light --project=ar-mobile-dark` | 4 passed after the final privacy-checkbox change |
| `npm run test:e2e -- tests/e2e/knowledge.spec.ts -g 'retrieved references'` | 16 passed across all locale/viewport/theme combinations after adding the knowledge-unavailable warning |
| `npm run test:e2e -- tests/e2e/knowledge.spec.ts -g 'demo workspace' --project=en-desktop-light --project=ar-mobile-dark` | 2 passed; Demo made no knowledge API calls |
| `npm run test:e2e -- tests/e2e/ai.spec.ts tests/e2e/automation.spec.ts --project=en-desktop-light --project=ar-mobile-dark` | 12 passed with the local **demo** backend; automation webhook responses were mocked |
| `npm run build` | Passed; 2,371 modules transformed |
| Local route/API smoke test | `/knowledge` returned HTTP 200; proxied `GET /api/knowledge?template=it-services` returned a valid empty knowledge list without writing data |
| Real Ollama RAG inference | Not run: free RAM stayed around 0.9-1.4 GB during final verification, below a comfortable margin for the installed model |
| Real n8n import/execution | Still pending from Phase 2; no n8n process was started |

An initial Phase 1/2 browser attempt had 2 failures because the fixed-port Vite test setup did not start the demo AI backend. Starting that local demo backend and rerunning the same 12 tests yielded 12 passes. This was a test-harness setup issue, not an Ollama or n8n result. The full legacy browser suite was not rerun; focused AI/automation regressions and all new knowledge routes were tested. New knowledge browser tests use mocked HTTP responses and cannot establish real-model grounding or live n8n behavior. The existing Phase 2 n8n limitation remains documented in [AI_PHASE2.md](AI_PHASE2.md).

## Controlled real-RAG preflight, 2026-12-30

The requested qwen3:1.7b real-inference test was **cancelled before loading a model or sending a prompt** because the laptop did not have adequate free memory. Windows reported 7.77 GB total RAM and 1.80 GB free initially. Vite and the demo AI backend were the only project listeners; both were stopped, leaving 1.88 GB free. The installed model manifest was read without inference and listed about 1.27 GB of layers on disk, before runner, context and OS overhead. This is not a measurement of peak runtime RAM. A conservative 3 GB free-memory preflight was used for this test; the machine did not meet it. The user could not free more memory and requested that the non-execution be documented.

On Windows, a metadata-only `ollama list` command unexpectedly launched the Ollama app. It was interrupted immediately; no model runner or analysis request was started. Final verification found 1.96 GB free RAM, zero Ollama processes and no listener on ports 11434, 5678, 8787 or 5186. n8n was not run. No model was downloaded or removed, and no existing ticket or knowledge document was changed.

Consequently, **CPU load under inference, response latency, actual source references and answer accuracy have no measured values** for this attempt. The earlier 4/4 lexical result and mocked provider/browser tests above are not substitutes for real Ollama inference. A future controlled run needs adequate free RAM, one fictional ticket and a small approved article, bounded `num_ctx`/`num_predict` settings, periodic RAM/CPU sampling and immediate termination if memory becomes critical. Ollama documents these generation controls in its [Modelfile reference](https://docs.ollama.com/modelfile); no generation settings or production configuration were changed in this cancelled attempt.
