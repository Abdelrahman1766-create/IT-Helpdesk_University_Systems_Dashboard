# Manual cloud integration verification

## Status

The latest [manual GitHub Actions run #2](https://github.com/Abdelrahman1766-create/IT-Helpdesk_University_Systems_Dashboard/actions/runs/52993977502) on 2026-12-31 used commit `123d61cc5d704466bdddcc6f15ba5b0309ddd97a`. Real integration **passed**; the simulated-response browser job **failed**. These are cloud results, not local inference. The diagnostic and grounding changes in this working tree have **not** been run in GitHub Actions, committed, or deployed.

| Latest observed result | Actual value |
| --- | --- |
| Browser | 65 passed, 7 failed out of 72; English desktop light 11/14, French desktop dark 10/14, Arabic mobile dark 14/14, Russian mobile light 14/14, workspace desktop light and mobile dark 8/8 each |
| Browser failures | Seven records: English `other`, `navigation_or_network`, `other`; French `other`, `timeout`, `navigation_or_network`, `other`. Every test name was `unidentified_test`, file/line `null`, and stack frames empty. |
| Real inference | Ollama `qwen3:1.7b`; 8/8 schema-valid responses; mean 15,132 ms per case; category 7/8 (87.5%); priority 2/8 (25%) including two correct omissions, but **0/6 correct assigned priorities** |
| RAG | Document retrieved and referenced in case 1; `evidenceQuoteMatched: false`, `answerGroundingVerified: false`. A source reference is not evidence that the suggested action follows from it. |
| n8n | Webhook completed, duplicate suppressed, demo rejected, human-review flag present, input unchanged; induced Ollama failure and retry completed in two attempts. |
| Resources | Lowest sampled available memory 12,577 MiB; 37 samples. `memoryPeakMiB` remained null, so peak usage is unknown. |

### Priority case audit (run #2)

| Case | Language | Expected | Actual | Correct? |
| --- | --- | --- | --- | --- |
| `en-hardware` | English | medium | none | no |
| `en-ambiguous` | English | none | none | yes |
| `ar-network` | Arabic | high | none | no |
| `ar-software` | Arabic | medium | none | no |
| `ru-hardware` | Russian | low | none | no |
| `ru-ambiguous` | Russian | none | none | yes |
| `fr-network` | French | high | none | no |
| `fr-software` | French | medium | none | no |

The evaluation scorer compares `null` to `null` for both ambiguous cases. Thus 2/8 is arithmetically correct; it is **not** evidence that the model assigned any priority correctly. The old `abstentionsCorrect` field counts *category* abstentions, not priority abstentions. The revised scorer and report add explicit priority-assignment and priority-abstention metrics plus each case's expected label; fixture labels are unchanged.

**Why the seven names are unavailable:** The job wrote the raw Playwright JSON only to `$RUNNER_TEMP/playwright-raw.json` and uploaded a counts-only artifact. The new summary parser expected `tests/e2e/ai.spec.ts`, but Playwright's JSON reporter actually emits `ai.spec.ts` relative to `testDir`; it therefore discarded file/line/title and in-repository stack frames. The downloaded job log has no test errors because stdout was redirected. None of the seven test names, exact messages, or UI root causes can be reconstructed from this run. The revised workflow keeps raw JSON transient on the runner and uploads a **structurally complete, sanitized Playwright JSON copy**, including all attempts and actionable redacted messages/stacks. Configuration structure remains, but environment values, stdout/stderr and attachment bodies are masked. Its effectiveness awaits an approved cloud rerun; error text may still include fictional UI content, so CI must continue using fictional data only.

### Earlier run

The first [manual GitHub Actions run #1](https://github.com/Abdelrahman1766-create/IT-Helpdesk_University_Systems_Dashboard/actions/runs/52988665650) used commit `78cd78514c4212050db438a1f28d699a9fdc6dd2`. It passed real integration but failed 6 of 72 simulated browser tests. Its baseline figures follow for comparison.

| Observed result | Actual value |
| --- | --- |
| Browser | 66 passed, 6 failed, 0 skipped out of 72; English desktop light 12/14, French desktop dark 10/14, Arabic mobile dark 14/14, Russian mobile light 14/14, workspace desktop light and mobile dark 8/8 each |
| Real inference | Ollama `qwen3:1.7b`; 8/8 schema-valid responses; mean 18,100 ms per case; category 6/8 (75%); priority 2/8 (25%) |
| Priority outputs | All eight cases omitted a priority. The two ambiguous cases correctly expected omission; six cases expected a concrete priority. This is the observed failure pattern, not a measured improvement from the new prompt. |
| RAG | Article retrieved and its ID attached to case 1; `answerGroundingVerified: false`. Source presence did not establish that the generated solution was supported. |
| n8n | Webhook completed, duplicate suppressed, demo rejected, human-review flag present, input unchanged; an induced Ollama failure and retry completed in two attempts. |
| Resources | Lowest sampled available memory 12,232 MiB; 38 samples. `memoryPeakMiB` was null, so peak usage is unknown. |

The first run also uploaded counts only. Its exact six test names, messages and stacks are unavailable for the same reason. Neither run justifies a specific English/French UI fix yet.

## Trigger and cost boundary

The only trigger in `.github/workflows/cloud-integration.yml` is `workflow_dispatch`. Both jobs use `ubuntu-latest` standard runners and require `github.event.repository.visibility == 'public'`. Private, internal, or unrecognized visibility **skips** both jobs instead of consuming potentially billable minutes. Check repository visibility before expecting a run. No self-hosted runner, paid API, or Vercel project is used. The workflow token has `contents: read` only, checkout does not retain Git credentials, and the temporary n8n encryption key is masked before later steps use it.

After a future approved fix is merged, open **Actions > Cloud integration verification > Run workflow** on that branch. Download the two `*-sanitized` artifacts. A skipped job is not a pass. Review the job's actual exit status as well as the JSON report; `*-status.json` reports whether the main verification step ran, and a setup failure may leave only that status file. Artifacts expire after three days. Do not upload raw Playwright output, n8n logs, Ollama logs, LocalStorage, or test ticket text.

## What runs

1. **Simulated browser regressions:** Node 24, `npm ci`, Chromium, and the existing AI, automation, knowledge, monitoring, and workspace Playwright tests. Four locale/device/theme combinations are selected: English desktop light, Arabic mobile dark, Russian mobile light, and French desktop dark; workspace desktop light/mobile dark checks run too. These tests snapshot LocalStorage before approval, verify that recommendations do not change saved tickets, and check explicit approval, demo isolation, and retry UI behavior. Their network responses are simulated; they do not prove a real-model browser interaction.
2. **Real integrations:** An isolated n8n 2.50.22 installation imports a temporary copy of the existing product workflow with a deterministic test-only ID, publishes it, and starts it on loopback. Its SSRF guard enables default blocked ranges with a narrow `127.0.0.1/32` exception for this backend; it is not a complete outbound firewall. The official Ollama installer is followed by stopping its systemd service, if present; a separate `ollama serve` process starts with explicit loopback, one-model, one-request, and 2048-context settings. The harness verifies that process's executable, arguments, environment, and API response before inference, and checks that `qwen3:1.7b` is installed. The Node API uses `AI_PROVIDER=ollama` and temporary data paths. It ingests one fictional knowledge article, checks lexical retrieval, runs eight fictional four-language cases **sequentially**, and sends one live fictional ticket through n8n. It then deliberately stops the controlled Ollama process, submits another ticket through n8n, verifies a failed backend inference in aggregate monitoring, restarts Ollama, and retries the **same ticket** successfully. It checks schema, source IDs, review flags, deduplication, demo rejection, input immutability, and metadata-only bridge logs. No customer data or notification is used.
3. **Safety:** The job requires at least 3 GiB effective available memory and 6 GiB free disk before n8n installation. It rechecks both after n8n installation, after Ollama installation, after model download, and before analysis; the script samples during every test and stops below 1.5 GiB effective memory or 1 GiB disk. Effective memory is the lower of host and cgroup headroom when a cgroup limit is present. The backend enforces a 60-second provider timeout; the jobs have 30- and 45-minute ceilings. A resource stop or model error fails the real job without falling back to Mock.

## Interpreting reports

`browser.json` is labeled `simulated-browser-responses`. Runs #1 and #2 contain only counts plus, in #2, anonymous error classes. The revised reporter adds static source-verified test titles, source lines and in-repository stack locations. A separate `browser-results.json` retains the Playwright JSON structure and every test result/attempt, with redacted error messages/stacks and sensitive values masked. `integration.json` records its configured provider separately from a provider/model actually observed in a valid response. The revised harness includes each fictional case's expected and actual priority, assignment/abstention metrics, and exact-quote provenance. A matching quote proves only that the quoted text occurs in the retrieved chunk, **not** semantic support for the entire answer; `answerGroundingVerified` stays false until human or stronger evaluation verifies it. It does **not** claim to have inspected browser LocalStorage in the real-service job. Failed or invalid inference counts as incorrect. A `passed` integration job means valid execution, **not** that accuracy met a quality threshold. Human review remains mandatory; no reply-sending feature exists. The bridge and aggregate monitoring prove a webhook round trip, not a separately audited n8n database execution count. The fictional dataset is small and not representative of production performance.

## Known limitations and follow-up

- All seven browser failures from run #2 remain unidentified individually. English and French desktop projects need a diagnostic rerun; inferred CSS or localization causes are not accepted as proven root causes. No local browser test was run for this follow-up because of the laptop memory constraint.
- The new fail-closed RAG behavior has mocked/unit coverage only. Run #2 still returned no evidence quote, so real Qwen3 answer faithfulness remains unverified. The initial priority rubric did **not** improve priority assignments on the eight real cases: all were omitted again. Another approved cloud run is needed to measure any later prompt change. If n8n import/publication, its local HTTP-node access, Ollama installation, or browser setup differs on a future runner image, the job should fail and the failure should be documented from its logs.
- The real n8n failure/retry uses a deliberately unavailable Ollama process. It verifies the webhook reached the backend through a failed provider counter, but does not exercise every possible n8n node error or retry after a network partition.
- The browser's ticket-preservation check uses simulated responses. The real-service job verifies input objects remain unchanged, but cannot inspect browser LocalStorage; a single browser-to-real-provider end-to-end run remains unverified.
- Resource checks run before and after setup stages, between model requests, and during workflow polling. They cannot preempt a short memory spike inside a single Ollama inference call; the runner's own limits remain the final safeguard.
- The workflow uses a pinned n8n release, but the vendor installation script and Ubuntu runner image are upstream inputs. Review their provenance and version policies before using this as a release gate. `npm ci` uses the project's lockfile.
- The local API is loopback-only and unauthenticated; this verification must stay on the ephemeral runner. Never expose the webhook/API to the internet or use real ticket data in CI.
- This does not deploy the dashboard or the separate Agensi Skill.
