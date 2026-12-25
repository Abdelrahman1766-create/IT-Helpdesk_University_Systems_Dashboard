# Helpdesk Dashboard

A configurable, browser-local helpdesk for multiple industries, built with React, Vite and TypeScript. English, Arabic, Russian and French interfaces share language-neutral ticket records. Phase 3 adds reviewed CSV/JSON exchange, workspace backups, reversible bulk operations, custom catalogs and provider-independent AI data contracts.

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
npm run test:e2e
npm audit --cache .npm-cache
```

Browser tests use Microsoft Edge: the Phase 1 regression suite, all four languages on desktop/mobile in both themes, and dedicated preference/fallback/storage/timezone cases. Install Edge before running them, or set `PLAYWRIGHT_CHANNEL` to an installed supported browser channel. Playwright starts an isolated test server when necessary and reuses an existing local server on port 5186 outside CI. Screenshots, traces and the HTML report are written to ignored `test-results/` and `playwright-report/` directories.

To test the production bundle rather than the development server, run `npm run build`, start `npm run preview -- --host 127.0.0.1 --port 5187 --strictPort`, then set `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5187` before running browser tests. When this variable is present, Playwright uses that server and does not start its own. On PowerShell use `$env:PLAYWRIGHT_BASE_URL = 'http://127.0.0.1:5187'`.

In a restricted Windows environment, start the fixed-port review server before `npm run test:e2e`; this avoids relying on process-tree termination permissions during Playwright's server teardown. Generated test output and the npm cache are excluded from Vite's watcher and HTML entry scan.

See [the Phase 1 report](docs/PHASE1.md) for the original architecture and migration work, [the Phase 2 report](docs/PHASE2.md) for localization and [the Phase 3 report](docs/PHASE3.md) for dashboard data-management changes. Phase 1/2 reports are retained as historical records; the current Arabic display-digit policy above supersedes the older Phase 2 description.

## Scope

The dashboard has no built-in AI analysis, provider connection, API key, authentication or backend. Phase 3 result examples are hand-authored contract fixtures. Nothing automatically applies an AI recommendation. LocalStorage and downloaded backups are not encrypted.

## Licensing

The project's license has not been changed. No root project license file was present during this phase; the owner must make an explicit licensing decision before commercial distribution. New dependencies use MIT or BSD-3-Clause licenses. See [Phase 3 dependency notices](docs/THIRD_PARTY_PHASE3.md) and retain all applicable dependency notices when redistributing. This is a dependency inventory, not a legal certification of the complete product.

## Original Tooling Notes

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
