# Import and Export

All parsing, review and downloads run in the browser. No upload service or backend is involved. Work on the correct browser origin and check the Working/Demo indicator before acting.

## Export Tickets

1. Open Data Management > Export, or use Export on the ticket-list bulk toolbar.
2. Choose all records in the active dataset, the filtered list, or the current selection. Check the count. The all-dataset scope includes its archived records; ticket-list filtered/selected scopes honor the visible archive filter.
3. Choose CSV or JSON. Notes are opt-in. Enable removal of personal fields when appropriate.
4. Inspect the preview and download. JSON preview matches the serialized download; the CSV preview includes its protective metadata.

The other dataset is never included implicitly. Selection order is preserved, and the exporter reads the actual stored records rather than trusting modified caller objects. Requester/workspace/note-author removal does not scrub names embedded in free text. A full portable restore requires [a workspace backup](BACKUP_RESTORE.md), not a redacted ticket export.

## Import Tickets

1. Open Data Management > Import and select/drop a `.csv` or `.json` UTF-8 file. Check the dataset and make a full backup first for important working data.
2. The application checks extension, size, encoding, schema, counts and structure. Empty files, malformed/truncated CSV, duplicate headers and unsupported JSON schemas are rejected.
3. For CSV, explicitly map columns to neutral fields. An input column cannot supply two target fields. Unmapped external columns are not imported; inspect the mapping before continuing. JSON does not silently drop unsupported ticket/note keys.
4. Resolve unknown category/department IDs: map to an existing definition, explicitly create a custom one with a reviewed label, or leave the row rejected. Labels are not translated. Selective import does not overwrite existing catalog definitions or workspace names/template. New definitions use the default blue color; a full backup preserves the entire catalog configuration.
5. Review row numbers, titles, identities, errors, duplicate strategy and selection. Review tables paginate at 25 rows. Download the error CSV (`row`, `field`, neutral `code`) for offline correction. The visible explanations are localized; machine codes remain stable.
6. By default, any invalid row blocks the operation. To continue with a subset, explicitly enable valid-only import and select the valid rows you intend to apply. No parser truncation or invalid-row skipping is treated as success without this review.
7. Confirm the summary. Existing-state revision and dataset must still match the preview. A stale preview requires a fresh review; it cannot overwrite newer changes.

### Duplicate Strategies

- **Skip:** retain an existing ticket with the same UUID. Titles and references do not trigger updates.
- **Clone:** create new ticket UUIDs, references and note UUIDs for the selected rows. This can resolve duplicate-identity/note-ownership conflicts but does not bypass invalid fields or dates.
- **Update:** explicitly confirm replacement of matching ticket fields by UUID. Preserve the existing UUID spelling, origin and creation time. Retain existing notes and append new non-conflicting note IDs. A changed note with an existing identity is a conflict, not an implicit overwrite; correct it or choose clone.

Rows targeting identities in the other dataset require explicit cross-dataset consent and cloning. They cannot update or move the other dataset's record. A marked file from a different dataset also requires consent; demo origin is reconciled only as part of that reviewed copy.

JSON requires explicit identities, references, origins and timestamps. CSV may generate missing IDs/references/timestamps at preview time; provided values are validated. Enum values must be `open` / `in-progress` / `resolved` and `high` / `medium` / `low`, regardless of interface language. See [Data Format](DATA_FORMAT.md) for exact limits and CSV formula round trips.

## Confirmation and Failures

Before publishing success, the store validates the complete candidate, verifies a raw recovery copy and the current revision, writes the new envelope, and reads it back. Quota/write failures leave the old published state intact. Conflicts or an unverifiable rollback enter the recovery/read-only path instead of claiming success. These are defensive LocalStorage steps, not a database transaction across tabs.

Do not clear browser data to troubleshoot an import. Preserve/download the original recovery text and a verified full backup first. See [Backup and Restore](BACKUP_RESTORE.md) for failure handling and storage limitations.

## Local Examples

- [Multilingual ticket JSON](examples/tickets.json)
- [Quoted multiline UTF-8 CSV](examples/tickets.csv)
- [Privacy-default AI input](examples/ai-input.json)

Samples are fictional. Tests parse the actual checked-in files and validate the JSON contracts; they are not screenshots or undocumented pseudo-formats.
