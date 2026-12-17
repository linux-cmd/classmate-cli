# School and Canvas

## Choose a connection

Use School → Preview fictional coursework to evaluate the interface offline. Confirm to save a sample snapshot. Disconnect and remove that cache before connecting a school. A single study profile holds one institution and account at a time. Local study tasks remain after disconnection.

The public application needs an institution-approved [Canvas OAuth registration](https://canvas.instructure.com/doc/api/file.oauth.html). ClassMate does not ship an institution key, shared secret, browser sign-in broker or refresh-token exchange. An institution must authorize its own client and provision a valid OAuth access token in the OS keyring for ClassMate. The service name is `classmate-canvas-oauth` and the account name is the exact HTTPS origin, with no trailing slash. Only an authorized local provisioning agent should write this entry. No tokens belong in commands, environment variables or files. Without this arrangement use calendar or document import.

For an individual developer testing only their own account where policy allows it, the source build also recognizes `CLASSMATE_CANVAS_PERSONAL_ORIGIN`. Set it to the exact authorized public HTTPS origin before launch. The personal test option is hidden otherwise and requires a separate policy confirmation and masked credential field. [Canvas prohibits requesting manually generated credentials from other users](https://canvas.instructure.com/doc/api/file.oauth.html). Never distribute personal credentials or use a testing grant as a multi-user login.

1. Choose **Connect Canvas**. Enter only the institution origin and check the displayed host before granting access.
2. Select the institution-provisioned method or the permitted personal test method. Choose active student courses. Personal grades and feedback are off by default.
3. Preview counts, sample titles, dates, data types and unavailable permissions. Confirm once to store a snapshot and a separate, origin- and account-bound keyring copy. Cancel leaves storage unchanged.
4. Use Refresh Canvas or enable hourly checks while the app runs. The connector performs a bounded full refresh. The last valid snapshot stays visible on failure. On revoked or expired grants, renew through the institution and reconnect. A new connection replaces a cache only after explicit removal. Removal deletes the local copy. Revoke or remove the original grant at the institution separately.

## Scope and limits

The adapter uses authenticated GET only against the [official REST API](https://developerdocs.instructure.com/services/canvas). It reads self profile ID, active student courses and syllabi, assignments with own submission, optional self submission comments, quizzes, modules and item titles, recent announcements, calendar events over the next 28 days and planner metadata. Available content depends on permissions and Canvas defaults. No file downloads, hidden questions, grade changes, messages or submissions. A past date without confirmed submission records is displayed separately from the Canvas missing flag. A local block completion never changes school status.

Only public HTTPS DNS names on the standard port are allowed. The transport checks public IPv4 addresses, pins the selected address and rejects redirects and cross-origin or path-changing pagination. Page, byte and retry limits apply. Local or private-only Canvas hosts are unsupported. Large institutions may require selecting fewer courses. No live institutional credentials were used for this release.

## Privacy and tutoring

The local SQLite cache is plaintext. Keep your profile private. The connector extracts text and omits submission bodies and student lists. The assignment view links back to the course. Review the selected excerpt before requesting AI help. Names or personal material can appear in free text even after automatic masking. Remove them with Edit excerpt or cancel. Do not share protected exam material. Only use services your school permits.

Scoped tutoring sends the reviewed excerpt, the current request and bounded follow-ups to the selected provider. It omits account IDs, keyring data, separate grade and feedback fields, and unrelated lesson and chat history. Session context stays in memory. Imported text can mislead an AI. Treat generated practice and diagnostic keys as provisional. They do not alter official grades or award mastery. Use Practice for persisted scored assessments.

Calendar imports reserve time locally. Use Planner → All tasks and history to create preparation tasks from events. Library imports are ordinary learning records and are included in learning backups and optional synchronization. [Snapshot privacy](snapshots.md) applies even when the file came from school.
