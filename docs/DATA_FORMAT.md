# Data Format, Version 1

## Storage Compatibility

`it-helpdesk:state` stores a JSON `HelpdeskData` envelope with `schemaVersion: 1`, a revision UUID, workspace configuration (or `null`), `dataMode: "live" | "demo"`, `tickets` and `demoTickets`. The mode selects which array the UI edits; it does not merge them. Phase 3 keeps schema version 1 and adds optional fields only. Opening existing Phase 1/2 data does not rewrite it. Unsupported versions remain read-only rather than being silently migrated.

Existing legacy `it-helpdesk:tickets` migration still creates and verifies a raw recovery copy and retains the source key. Language (`it-helpdesk:language`) and theme (`it-helpdesk:theme`) are separate preferences, not translated ticket fields. Unrelated origin storage keys are not included in exports/backups.

## Tickets

The TypeScript source of truth is [ticket.ts](../src/types/ticket.ts). A record contains:

| Field | Meaning |
| --- | --- |
| `id` | UUID identity; UUID comparisons are case-insensitive without rewriting the stored spelling. |
| `reference` | Human-facing reference, not the update identity. |
| `origin` | `user`, `legacy` or `demo`; working data cannot contain demo-origin records. |
| `requesterName`, `department`, `title`, `description` | Original user strings, not translations. |
| `departmentId` | Optional stable catalog link; historical free-text department values remain supported. |
| `category` | Stable built-in or custom category ID. |
| `status` | `open`, `in-progress`, `resolved`. |
| `priority` | `high`, `medium`, `low`. |
| `createdAt`, `updatedAt` | ISO 8601 timestamps with explicit timezone. |
| `archivedAt` | Optional archive timestamp. Removing this field restores the ticket. |
| `notes` | Array of `{ id, author, text, createdAt }`; note IDs must not collide with ticket/note identities. |

Accepted import timestamps contain a complete date/time, seconds, optional 1-3 fractional digits, and `Z` or an explicit offset. Impossible calendar dates are rejected. Original timestamp strings are retained; the UI formats Gregorian dates and numbers in the selected locale, using **UTC and a 24-hour clock**. New generated timestamps use UTC ISO strings.

User content, punctuation, whitespace, Unicode, emoji and line breaks are preserved. Validation may use trimmed text to check whether a required value is empty; it does not replace the saved value with trimmed text. Labels are localized at render time; raw custom labels and IDs are not translated when language changes.

## Catalogs and Workspaces

Workspace fields are `organizationName`, `workspaceName`, `templateId`, `customCategories` and `customDepartments`. Template IDs are `general-business`, `university`, `it-services`, `e-commerce`, `telecommunications` and `customer-support`.

Custom definitions are `{ id, label, color?, archived? }`. IDs follow `^[a-z][a-z0-9-]{0,63}$`; generated custom IDs use a UUID-based neutral prefix. Allowed color tokens are `blue`, `green`, `amber`, `red`, `violet`, `neutral`. Built-in labels come from interface catalogs; custom labels remain exact. Duplicate-name comparison ignores surrounding whitespace, Unicode normalization differences and letter case without changing the stored label. Usage spans both datasets and archived tickets. Used custom definitions cannot be archived. Built-ins cannot be edited or archived.

Renaming a custom department links matching historical free-text records to its stable ID, but does not rewrite their raw department string, timestamps or notes. Ticket-list filters, badges and forms use catalog IDs where available.

## Ticket Exchange JSON

See [tickets.json](examples/tickets.json) and [dataExchange.ts](../src/types/dataExchange.ts).

```json
{
  "kind": "helpdesk-tickets",
  "schemaVersion": 1,
  "exportedAt": "2026-12-22T12:00:00.000Z",
  "dataset": "live",
  "workspace": { "templateId": "general-business" },
  "options": { "includeNotes": false, "excludePersonal": true },
  "categories": [],
  "departments": [],
  "tickets": []
}
```

Exports include only relevant catalog metadata and explicitly allowlisted ticket fields. A non-empty import must reference known or explicitly mapped/created definitions. An empty export is valid as a file, but an import with no actionable rows cannot be applied.

With `includeNotes: false`, the notes field is omitted. With `excludePersonal: true`, requester names, organization/workspace names and note authors are omitted. This is field removal, **not anonymization**: descriptions, department names and other free text may still identify people. A redacted export may lack required requester data for re-import. Use a full backup for faithful restoration.

## CSV

CSV uses neutral field names corresponding to the ticket fields, plus `_dataset` and `_formula_escaped`. Notes, when enabled, are JSON in a quoted cell. All cells are quoted, rows use CRLF, and a UTF-8 BOM helps Excel recognize multilingual content. See [tickets.csv](examples/tickets.csv).

Potential spreadsheet-formula cells are prefixed with an apostrophe. `_formula_escaped` contains a JSON list of the exact fields escaped on that row. This importer removes only those recorded prefixes, allowing exact round trips without stripping an original apostrophe. Keep that column when round-tripping. Third-party spreadsheet software may interpret CSV differently; do not treat CSV as a sandbox for untrusted files. A JSON export avoids spreadsheet interpretation entirely.

External headers can be mapped explicitly. Text fields stay strings; translated status names, priorities and informal dates are not guessed. Use neutral enum IDs and explicit ISO timestamps. CSV can generate missing identities/references/timestamps; JSON preserves and validates its explicit identities and dates.

## Enforced Limits

| Limit | Value |
| --- | --- |
| Ticket import file | 2 MiB UTF-8 |
| Full backup file | 8 MiB UTF-8 |
| Import rows | 2,000 |
| Import result / full-backup validation, both datasets combined | 2,000 tickets |
| Serialized imported/restored state / full-backup validation | 2,097,152 UTF-16 code units |
| CSV columns | 40 |
| Custom definitions | 100 per catalog |
| Definition label | 120 code units |
| Imported name/department/reference | 500 code units |
| Imported title | 1,000 code units |
| Description | 10,000 code units |
| Note text / notes per ticket | 5,000 code units / 100 |

These are file-workflow safety ceilings, not promised LocalStorage capacity or a global limit retroactively imposed on existing CRUD workflows. Browser quota includes existing recovery copies and unrelated data, so a write may fail earlier. Ordinary create/edit forms retain their tighter ergonomic constraints (for example a 90-character title) and existing browser-quota behavior. A historical or manually grown workspace is not silently truncated or rewritten on startup; an import/full-backup operation exceeding its safe bounds is rejected with a visible error. Keep the workspace within the documented portability ceilings when relying on full-backup round trips; a larger-data storage design is outside this LocalStorage phase.

## Other Envelopes

Full backups use `kind: "helpdesk-backup"`, `schemaVersion: 1`, `storageSchemaVersion: 1`, `createdAt`, `data`, `preferences`, and an integrity object. See [Backup and Restore](BACKUP_RESTORE.md).

AI files use distinct `helpdesk-ai-input` / `helpdesk-ai-results` kinds and schema version 1. They are not ticket-import or backup files. See [AI Data Contract](AI_DATA_CONTRACT.md) and the executable [JSON schemas](schemas/).
