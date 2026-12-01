# UniPulse engineering handoff update

Revision 2.0 - 1 December 2026 (Asia/Bangkok)

Working tree based on e44373c; uncommitted, not deployed.

**33 original bugs: 14 fixed in code, 4 partial, 15 open.** Fixed does not imply completed browser acceptance. 18 technical-debt items are separate and overlap bug entries.

The PDF is the formatted handoff; this companion provides editable status and file references.

## Bug register

### BUG-01 | HIGH | Fixed - Event deletion crashes
Hoisted the role constant and normalized owner IDs. Tests cover deletion by the owner and denial for other organizers.
Files: `back/src/modules/events/events.service.js`

### BUG-02 | HIGH | Fixed - Admin creation schema mismatch
Uses isVerified and a valid coordinator default. Repository contract tested; current database columns checked previously. Clean-database bootstrap is still untested.
Files: `back/src/modules/admin/admin.repository.js`

### BUG-03 | HIGH | Partial - Login ignores account state
Suspension and pending OTP verification are checked. Authentication reloads current roles/status. Legacy non-OTP registration remains usable; universal email verification is not implemented.
Files: `back/src/modules/auth/auth.service.js; back/src/middlewares/authMiddleware.js`

### BUG-04 | HIGH | Open - OTP generation and lifecycle
Cryptographic generation, hashed storage, purpose separation, attempt limits and one-time consumption still need implementation.
Files: `back/src/modules/auth/otp.service.js`

### BUG-05 | HIGH | Fixed - Achievement update SQL keys
Only name, description, icon and criteria can be updated. Unexpected fields are rejected before a database write; regression test passes.
Files: `back/src/modules/achievements/achievements.repository.js`

### BUG-06 | HIGH | Open - Public check-in code exposure
Public event queries still expose broad event records. Restrict code visibility and define secure check-in proof before production use.
Files: `back/src/modules/events/events.repository.js; savedEvents.repository.js`

### BUG-07 | HIGH | Partial - Unrestricted check-in and XP
Approved-event check and transactional duplicate-award protection added. Date windows and mandatory proof for the event-ID route remain unresolved.
Files: `back/src/modules/attendance/attendance.service.js; attendance.repository.js`

### BUG-08 | MEDIUM | Fixed - Role switching demotes admins
Admin/custom-admin accounts cannot switch participant roles. Organizer navigation no longer toggles its role. Student-to-organizer switching remains supported; reauthentication/auditing are future hardening.
Files: `back/src/modules/auth/auth.service.js; front/src/App.jsx; Navbar.jsx`

### BUG-09 | MEDIUM | Open - Registration capacity race
Count-then-insert remains non-transactional. Concurrent registrations can exceed capacity. Add a database transaction and concurrency test.
Files: `back/src/modules/registrations/registrations.service.js`

### BUG-10 | MEDIUM | Fixed - Attendance history disagreement
Organizer and self check-in use one transaction for registration status/time, history, XP and upcoming removal. Rollback and missed-to-attended cases tested with mocked connections.
Files: `back/src/modules/attendance/attendance.repository.js; history/history.service.js`

### BUG-11 | MEDIUM | Open - Missing achievement triggers
Friend-count and achievement-count unlocks remain unwired. Add trigger calls and unlock tests.
Files: `back/src/modules/achievements/achievements.service.js; friends/friends.service.js`

### BUG-12 | LOW | Open - Profile achievement criteria mismatch
The fullName/bio test still differs from the avatar/bio description. Choose the intended criterion and align code and seed text.
Files: `back/src/modules/achievements/achievements.service.js`

### BUG-13 | LOW | Open - Incomplete dashboard count buckets
Initialize every built-in role and event status, including draft, and preserve zero-count categories.
Files: `back/src/modules/admin/admin.repository.js`

### BUG-14 | LOW | Open - Saving an unknown event returns 500
Check event existence and return 404 before inserting a saved-event record.
Files: `back/src/modules/savedEvents/savedEvents.service.js`

### BUG-15 | MEDIUM | Open - Backup collisions and unsafe restore
Use collision-resistant filenames and isolated restore validation. Existing restore remains destructive and non-transactional.
Files: `back/src/modules/backup/backup.service.js; backupDump.util.js`

### BUG-16 | MEDIUM | Open - Partial custom-admin account creation
The separate user, role and credential writes still need a real shared connection transaction and rollback.
Files: `back/src/modules/admin-roles/admin-roles.service.js`

### BUG-17 | MEDIUM | Open - Custom-admin deletion safeguards
The dedicated account-deletion path still needs self-deletion and last-superadmin protection. Do not assume the users service covers this route.
Files: `back/src/modules/admin-roles/admin-roles.service.js`

### BUG-18 | MEDIUM | Partial - Attendance cleanup marks wrong events
Cleanup now filters approved events; history display uses the same 30-minute grace interval. Timezone policy and organizer override are not complete.
Files: `back/src/jobs/attendanceCleanup.js; attendance/attendance.service.js`

### BUG-19 | MEDIUM | Open - Password reset reveals account existence
Known and unknown emails still need indistinguishable responses, plus rate limiting.
Files: `back/src/modules/auth/otp.service.js`

### BUG-20 | HIGH | Fixed - Demo passwords displayed at login
Removed the credential panel. Previously exposed credentials were not rotated in this repair and must be handled separately.
Files: `front/src/components/pages/Login.jsx`

### BUG-21 | MEDIUM | Fixed - Login loses requested return page
ProtectedRoute and Login now use redirectTo. Guards wait for authentication loading; admin login chooses the admin landing page. Router interaction tests remain pending.
Files: `front/src/App.jsx; components/pages/Login.jsx`

### BUG-22 | MEDIUM | Open - Organizer placeholder routes
Reports still renders Events and settings renders Profile. Decide whether to build dedicated pages or hide these routes.
Files: `front/src/App.jsx`

### BUG-23 | HIGH | Fixed - Deleted event remains visible
Normalizes id/_id and string/number values before filtering. A frontend regression test covers all variants.
Files: `front/src/components/pages/MyEvents.jsx; utils/demo.js`

### BUG-24 | HIGH | Open - Legacy History Load More is inert
The old History component has an unwired control. Current /history uses UserHistory, reducing exposure; remove the unused component or implement pagination.
Files: `front/src/components/pages/History.jsx; App.jsx`

### BUG-25 | HIGH | Fixed - Wrong profile attendance total
Uses attendance history entries with Attended status instead of the capped upcoming-event list. Live browser/data acceptance remains pending.
Files: `front/src/components/pages/Profile.jsx`

### BUG-26 | MEDIUM | Fixed - Placeholder achievements imply awards
Replaced fabricated badges with a truthful empty state when no achievements are returned.
Files: `front/src/components/pages/Profile.jsx`

### BUG-27 | MEDIUM | Fixed - Upcoming statistic links to history
The statistic now opens /upcoming.
Files: `front/src/components/pages/StudentHome.jsx`

### BUG-28 | MEDIUM | Open - Search requests race on keystrokes
Add debounce and stale-request cancellation. Rapid typing can still trigger unnecessary requests or stale results.
Files: `front/src/components/pages/Events.jsx`

### BUG-29 | MEDIUM | Fixed - Location picker ignores loaded values
Marker derives from the value prop and a map effect recenters on changed coordinates. Visual map rehearsal is pending.
Files: `front/src/components/common/LocationPicker.jsx`

### BUG-30 | MEDIUM | Fixed - Scanner camera survives tab changes
Added tab/unmount cleanup, late-start cancellation handling and duplicate-decode guard. Camera hardware/permission behavior has not been tested in a browser.
Files: `front/src/components/pages/ScanQR.jsx`

### BUG-31 | MEDIUM | Open - Admin pagination stops at five pages
Implement a sliding page window or next/previous controls that reach every page.
Files: `front/src/components/admin/AdminUsers.jsx; AdminEvents.jsx; AdminVerification.jsx; AdminSettings.jsx`

### BUG-32 | MEDIUM | Partial - Incomplete system health can crash
Missing object guards, request-failure Retry state and invalid-uptime handling added. Some absent memory/platform fields still need explicit unavailable labels.
Files: `front/src/components/admin/AdminSettings.jsx`

### BUG-33 | MEDIUM | Fixed - Draft date shifts to UTC
Local date-input helper used for create/edit, and saveDraft passes a Date to the MySQL driver instead of UTC wall-clock text. Backend/frontend regression tests pass.
Files: `back/src/modules/events/events.service.js; front/src/utils/demo.js`

## Technical debt

### TD-01 | HIGH | Open - Secrets and database TLS
Fallback secrets and disabled certificate verification remain. Validate configuration, load the CA correctly and rotate exposed values.

### TD-02 | HIGH | Open - Rate limiting and OTP lockout
Add authentication/OTP throttling, retry limits and abuse tests.

### TD-03 | HIGH | Partial - Token/session design
Current DB role/status is now loaded, and frontend 401 clears session state. LocalStorage tokens, expiry/revocation and refresh design remain.

### TD-04 | MEDIUM | Open - CORS and security headers
Origin allow-list, CSP/headers and deployment HTTPS configuration remain.

### TD-05 | MEDIUM | Open - Error and log disclosure
Sanitize production error responses and sensitive URL logging.

### TD-06 | HIGH | Open - Uploads and SVG exposure
Require upload authentication, validate file content and restrict risky formats/serving behavior.

### TD-07 | HIGH | Open - SQL console capability
Arbitrary SQL execution remains powerful. Restrict statements/roles and use an isolated demo database for destructive examples.

### TD-08 | HIGH | Open - Recoverable admin credentials
Replace encrypted recoverable passwords with hash-only storage and safe account-reset flows.

### TD-09 | HIGH | Partial - Mixed role/permission model
Strict role guard bypass and coordinator admin promotion closed. Fine-grained custom-role semantics and endpoint/UI parity still need review.

### TD-10 | MEDIUM | Partial - Tests and delivery gates
16 backend and 4 frontend tests added. No comprehensive UI/API integration suite or CI gate; full-repository lint remains failing.

### TD-11 | HIGH | Open - Schema and migration drift
Current columns were checked read-only. Baseline/migrations, duplicate numbering and seed scripts were not reconciled or tested from an empty database.

### TD-12 | HIGH | Implemented - Hardcoded frontend origins
API and image URL helpers plus Vite API/upload proxy replace frontend localhost literals. Production hosting still needs explicit routing/configuration.

### TD-13 | MEDIUM | Partial - Session validation and swallowed errors
Missing-token and 401 session handling improved. Broad fetch/error UX, stored-user validation and timer cleanup remain.

### TD-14 | MEDIUM | Open - Accessibility gaps
Dialog focus/semantics, keyboard use, labels and announcements still need an accessibility pass.

### TD-15 | MEDIUM | Open - Auth query overhead and logging
Role queries still run per request and some failures are swallowed. DB account validation adds another query; measure before caching.

### TD-16 | MEDIUM | Open - Unsafe helper scripts and stale scaffold
Audit scripts before use; remove hardcoded account assumptions and protect production data.

### TD-17 | MEDIUM | Partial - Documentation drift
This handoff and demo checklist record the repair status. Older backlogs, point totals and permission naming have not all been synchronized.

### TD-18 | MEDIUM | Open - Performance work
Pagination bounds, query plans, N+1 work and caching remain. Releasing the startup connection fixes one leak only.

## Validation
16 backend and 4 frontend tests rerun successfully on 1 December 2026. git diff --check passed. Prior repair-session evidence: build passed, changed-source lint had zero errors/six warnings, backend syntax passed, read-only API/proxy and role checks passed, current DB columns checked. Full lint still has unrelated errors. Browser/device walkthrough unavailable. No live destructive workflow, load/concurrency test or clean-DB bootstrap performed.

## Operations and remaining work
See `demo-checklist.md` and PDF pages 7-8. Keep original handoff for baseline findings and roadmap. No credentials, live records or pre-existing dependency-lock changes replaced. Full security hardening remains outstanding.
