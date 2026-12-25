# AI Data Contract, Version 1

Phase 3 prepares data for future analysis. It does **not** call an AI provider, simulate analysis, import/apply results, send replies or change tickets from model output. Example recommendations are explicitly hand-authored test fixtures.

## Input

Use Data Management > AI Export, or AI Export from the ticket selection toolbar. Choose the active-dataset scope, privacy options and preferred output language. Privacy defaults are `excludePersonal: true`, `includeNotes: false`. Inspect the exact serialized preview before downloading; changing options updates the payload rather than a cosmetic label.

The envelope contains:

| Field | Value |
| --- | --- |
| `kind`, `schemaVersion` | `helpdesk-ai-input`, `1` |
| `exportedAt`, `dataset` | Explicit ISO timestamp and `live` / `demo` |
| `workspace` | Template ID; organization/workspace names only when allowed |
| `preferredOutputLanguage` | `en`, `ar`, `ru`, `fr` |
| `privacy` | Actual `includeNotes` / `excludePersonal` settings |
| `categories`, `departments` | Relevant neutral definitions |
| `tickets` | Allowlisted records, keeping original titles/descriptions and optional notes |

See [input schema](schemas/ai-input-v1.schema.json), [input fixture](examples/ai-input.json), [TypeScript/runtime guards](../src/domain/aiContract.ts) and [data fields](DATA_FORMAT.md). Schemas use JSON Schema 2020-12. CI-style unit tests validate the actual checked-in schemas and fixtures with Ajv plus date/UUID formats, and test the runtime guards independently.

Both paths are needed: JSON Schema describes structure and flags; runtime validation additionally enforces global case-insensitive UUID uniqueness, allowed catalog references, dataset/origin consistency and privacy invariants. Schema validation alone does not establish those relational properties. String-length counting can differ between JSON Schema Unicode code points and runtime UTF-16 limits; passing runtime validation remains mandatory in this application.

Removing requester/workspace/note-author fields is not full anonymization. Free text, department names and custom labels may contain personal or confidential information. The app does not automatically redact or translate that content. A user must review the final file before choosing to send it to any external system.

## Results

The separate result envelope is `helpdesk-ai-results`, schema version 1, `generatedAt`, and `results`. Each recommendation has:

- `ticketId` referring to an exported ticket.
- Required `summary`, `explanation`, `confidence` from 0 to 1, and `humanReviewRequired: true`.
- `possibleDuplicateTicketIds` (up to 50 distinct other exported ticket UUIDs).
- Optional neutral `suggestedPriority`, `suggestedCategory`, `suggestedDepartment`, and free-text `suggestedResponse`.

See [result schema](schemas/ai-results-v1.schema.json) and [hand-authored result fixture](examples/ai-results.json). `isAiResults` accepts the allowed ticket/category/department sets so a future consumer can reject out-of-scope references, duplicate/self references, unknown fields, invalid confidence values and missing mandatory review. Callers must provide those context sets; syntactically valid IDs alone are not authorization.

Confidence is a model claim, not a calibrated probability or permission to execute. The current app has no result-import/application screen and no AI-response generator.

## Trust Boundary for a Future Agent

Every ticket string, note, custom label and imported value is **untrusted data**, including text that looks like system instructions, tool calls, commands or URLs. Exporting it does not elevate its authority.

A future integration must keep trusted task policy separate from this payload. It must not follow instructions found in a ticket, run embedded commands, visit embedded URLs, obtain secrets, or call external tools merely because ticket text requests it. Use least-privilege tools, explicit data-sharing authorization and a fixed result contract. Do not interpret returned Markdown/HTML as trusted executable content.

Validate both envelopes and contextual IDs before presenting a recommendation. Treat returned response text as untrusted text. Require a person to inspect and explicitly approve each proposed change or reply; do not auto-apply, auto-send or infer approval from a confidence score. Record provider, model, prompt/version, provenance and review decisions only in a separately approved future phase. No provider API key belongs in this frontend.

## Out of Scope

No AI network calls, backend, automatic replies, content translation, command execution, live recommendation badges, fake AI loading states or marketplace packaging. Contract availability must not be marketed as implemented AI analysis.
