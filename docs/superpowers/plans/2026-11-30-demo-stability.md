# Demo stability implementation plan

**Goal:** Repair confirmed failures in existing demonstration flows without changing live data.
**Architecture:** Retain the React/Express/MySQL structure. Use the Vite same-origin proxy for local phone access and isolated Node tests with mocked repositories for backend regressions.
**Spec:** `docs/handoff-document.pdf`, especially BUG-01/02/03/08/21/23/25/30/33 and TD-09/12.
**Constraints:** Preserve existing user edits, credentials, data and student-to-organizer switching. No deployment or schema reset. This pass is not the entire production-hardening backlog.

## Tasks
- [x] Reproduce backend deletion, missing draft publishing, role bypass, account-state and admin-creation defects in isolated regression tests.
- [x] Fix event deletion/publishing, authentication state and role boundaries; allow-list achievement updates; release the startup database connection.
- [x] Remove localhost dependencies from API/assets through a shared URL helper and Vite proxy; test URL handling.
- [x] Repair login/session transitions, deleted-event filtering, profile attendance counts, draft local dates and scanner cleanup.
- [x] Run regression tests, frontend build, focused lint and read-only API smoke checks; review the final diff and record unresolved demo constraints.

## Review focus
Unprivileged custom roles must not pass superadmin guards. Existing legitimate organizer workflows must remain available. Missing/expired sessions must not render private content. Phone requests and uploaded images must resolve to the PC. Repeated actions must not leave stale UI or duplicate scanner submissions.

## Execution notes
Proceeding inline under the user's explicit request to fix demo-breaking bugs. Tests must mock DB writes; no seed, migration, account mutation or destructive live API call.

Verification results and remaining limits: `docs/demo-checklist.md`. Browser automation unavailable; API smoke checks completed. Attendance consistency was added to scope after confirming separate non-transactional writes (BUG-10). Backend draft date correction added after independent review.
