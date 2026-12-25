# Backup and Restore

## Full Backup Versus Ticket Export

A full backup includes workspace configuration, both working and demo datasets (including archived tickets and notes), custom catalogs/colors/archive flags, active data mode, schema/revision metadata, creation timestamp and an allowlisted language/theme snapshot. It does not copy arbitrary LocalStorage keys or old recovery-key history.

A ticket export is a selected projection of one dataset and may deliberately omit notes or names. It is not a full workspace restore file. Keep full backups outside browser storage; recovery copies in the same origin are not an independent disaster-recovery mechanism.

## Download

1. Open Data Management > Backup and download the full JSON backup.
2. Keep the file in a location appropriate for its contents. Files are plain text and are **not encrypted**.
3. Before relying on a backup, use the restore preview to validate its metadata/checksum without confirming replacement. For important data, also verify restoration in a separate disposable browser profile/origin and inspect the result.

The backup envelope uses `kind: "helpdesk-backup"`, `schemaVersion: 1` and `storageSchemaVersion: 1`. `integrity` contains `{ "algorithm": "SHA-256", "value": "<64 lowercase hex characters>" }` over UTF-8 `JSON.stringify(payload)` of the envelope without `integrity`. Payload fields are reconstructed in the implemented order; nested property order is retained. This is not an RFC canonical-JSON format. Editing/reordering nested objects may invalidate the checksum.

The checksum detects accidental content changes. It provides **no sender authentication, encryption or protection against a person who can regenerate the checksum**. Accept backups only from sources you trust and inspect their contents. Web Crypto requires a secure context (localhost is supported).

## Restore

1. Select a `.json` backup, up to 8 MiB. The app checks schema, structure, UUID uniqueness, dataset isolation, bounds, dates and checksum before showing the review.
2. Inspect creation time (displayed in UTC), workspace/template and working/demo counts. A full restore replaces **both** datasets and catalogs; it is not a merge.
3. Confirm the replacement explicitly. Cancelling does not write any state.
4. The store validates the backup again, checks that the current workspace revision is unchanged and creates a verified recovery copy of the current raw state before replacing it.
5. Success is published only after the written state is read back and verified. Reload and inspect important restored records.

The backup records language/theme for reference, but **restore keeps the user's current language and theme**. It does not overwrite those separate preference keys. Unrelated origin keys are untouched. An empty installation can enter the backup tab before workspace setup and restore a valid full workspace there.

## Failure and Recovery

- Invalid JSON, unsupported versions, integrity failures and oversized data do not overwrite the workspace.
- A changed revision requires reloading/reviewing current data; the stale restore is not applied.
- A recovery-copy failure aborts the protected operation before replacement.
- A failed write is checked for side effects. Known attempted writes or malformed readbacks trigger a verified rollback attempt; malformed readbacks are preserved before rollback. A different valid state is treated as a conflict, not overwritten as a rollback target.
- If the store cannot establish a trustworthy current state, it becomes read-only and exposes the existing recovery controls. Download the original raw recovery data and retain any verified full backups before taking further action.

Legacy corrupt/unsupported records still use the Phase 1 recovery screen: retry, download the original record, or explicitly start again after a verified raw backup. A corruption recovery-text download is not automatically a valid full-backup file. It is evidence to retain, not a file to blindly feed to ticket import.

## Operational Limits

LocalStorage is tied to the browser profile, protocol, host and port. Private browsing, clearing site data, a different port/profile or a failed device can make data unavailable. There is no cloud copy, login, shared database or background synchronization service.

There is also no database transaction or cross-tab mutex. Optimistic revision/raw-state checks catch observed conflicts but cannot guarantee serializable writes during the smallest cross-process race window. Prefer one editing tab for important batch operations.

Protected operations retain raw recovery copies. They are **not automatically purged**, and there is no backup-history management screen in this phase. Browser quota may be exhausted before the application size limits. Never remove recovery keys or clear site data before keeping and verifying independent downloaded backups. A future quota/history UI is a separate follow-up, not implemented here.
