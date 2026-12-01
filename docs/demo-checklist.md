# Demonstration readiness - 30 November 2026

This repair pass targets failures in existing workflows identified in `handoff-document.pdf`. It does not close the full production security backlog.

## Before presenting

1. Run `npm run dev` in `back` and `front`. Restart both if they were running before the changes.
2. Sign out and back in once to refresh the browser session.
3. Use `http://localhost:5173` on the PC, or the PC's current Wi-Fi address on the same network. Vite proxies `/api` and `/uploads` to port 4000, so phones no longer need a separate backend URL.
4. Leave `VITE_API_URL` unset for this local setup, or set it to `/api`. An old `VITE_API_URL=http://localhost:4000/api` overrides the proxy and will still break on phones. Restart Vite after environment edits.
5. Phone camera scanning requires HTTPS. On ordinary LAN HTTP, use the six-digit check-in code instead. Keep a registered attendee account and an approved event ready.
6. Internet access is still required for the remote database, map tiles and email workflows. Do not demonstrate database restore or arbitrary SQL commands against valuable data.

## Rehearse these paths

- Student: log in, browse events, register, check in with the organizer's code, view attendance history and the profile attendance count.
- Organizer: open dashboard without being switched back to student; create an event, save/reopen a draft and verify its time; publish a completed future draft for approval. Test deletion only with an event you intentionally created for rehearsal.
- Admin: log in to the admin dashboard, approve that event, inspect users and system health. Students and organizers must receive 403 from admin APIs.
- Phone/tablet: open menu at 390px and 775px; verify navigation, profile images and code entry. Switch scanner tabs and leave the page to check camera shutdown.

## Repairs made

- Event deletion ReferenceError, ownership ID comparison, stale deleted-event list, missing publish endpoint and client-supplied approval status.
- Draft/edit local date formatting and backend draft time conversion; map marker and viewport synchronization.
- Hardcoded API/image origins; local same-origin API/upload proxy and bounded request timeout.
- Login return path, admin landing page, stale session clearing, unintended organizer/admin demotion and displayed demo credentials.
- Custom-role bypass of strict role guards; current database role/account-state checks; coordinator promotion to admin blocked.
- Admin creation verification-column/default-role mismatch; achievement update column allow-list; startup database connection released.
- Atomic registration/history/XP attendance writes, duplicate-award guard and missed-to-attended correction. Cancelled/unapproved events excluded from attendance cleanup/check-in.
- Profile attendance totals and empty achievements state; Upcoming link; approved-event QR list; scanner duplicate callbacks and asynchronous cleanup; missing system-health data guards.

## Verification evidence

- `npm test` in `back`: 16 isolated tests passed, using mocked repositories/connections (no live mutations).
- `npm test` in `front`: 4 tests passed.
- `npm run build` in `front`: passed; existing large-bundle warning remains.
- Changed frontend source lint: zero errors, six existing hook/refresh warnings. Full repository lint still has errors in untouched files.
- Changed backend JavaScript syntax and `git diff --check`: passed.
- Running API and Vite proxy: health/event listing 200; anonymous admin access 401.
- Read-only requests with locally signed test sessions for existing active roles: student/organizer `/auth/me` 200 and admin APIs 403; superadmin endpoints 200. No live account/event/attendance records were changed during validation.
- Database column compatibility checked read-only. Independent code review completed; reported draft-time issue repaired with a regression test.
- Browser automation host was unavailable: visual phone/tablet behavior, camera hardware and full interactive workflows still need rehearsal.

## Remaining limits

The existing non-OTP registration flow is preserved; email verification is enforced for pending OTP registrations, not retroactively on legacy users. The full handoff backlog remains open, including OTP lifecycle/rate limits, secret/TLS hardening, recoverable admin credentials, SQL-console/restore controls, schema bootstrap, registration-capacity races and finer custom-role policies. Check-in proof/code exposure and time-window rules also need a separate security pass. Do not describe this repair as a production-security certification.

No credentials, certificate files, live data, or existing dependency-lock changes were replaced by this repair.

## Update - 1 December 2026: demo flow and attendance

### What changed

- `/admin` and any `/admin/*` URL redirect non-admin users away; admin UI never renders for students or organizers.
- "Register for Event" opens a confirmation dialog showing date and remaining spots. The button reads "Event full", "Registration closed", "Not open for registration" or "Your event" when registration is not allowed.
- Registration locks the event row in a transaction, so two students racing for the last seat cannot oversell it. The loser receives "Event is full".
- Event cards (My Events, organizer and admin recent events, History, Upcoming) open the event on click or Enter; nested buttons and map links keep their own action.
- Organizer cards and dashboard rows show attended and registered/max counts, refreshed every 10 seconds.
- "Attendance" opens a wide popup: totals (registered / attended / missing / pending), status filter, name search, and an inline attendee profile limited to safe fields. Only the event owner and event managers can load it.
- The same popup displays the six-digit check-in code and can email it to registered students who have not checked in (confirmation required). Emailed codes allow remote check-in.
- Students check in at `/check-in` with the six-digit code. QR changes are deferred to a later version.
- "Missing" starts only after the check-in window closes (`CHECKIN_CLOSES_HOURS_AFTER`, default 48 h). Create demo events within the next 7 days (`CHECKIN_OPENS_HOURS_BEFORE`, default 168 h) so code check-in works.
- Check-in attempts are rate-limited per user (not per IP), so a class on one Wi-Fi network does not lock each other out.

### Rehearsal order

1. Student: log in, type `/admin` in the address bar, confirm redirect.
2. Organizer: create, edit, and delete a throwaway event; submit a real one.
3. Admin: approve it in `/admin/verification`.
4. Student: open the event, register through the confirmation dialog.
5. Organizer: My Events, "Attendance", display code. Student: `/check-in`, enter the code.
6. Student: History and Upcoming cards. Organizer: counts update and the attendee appears as Attended.

### Verification evidence

- `back` `npm test`: 22 passed (mocked repositories; no live data changed).
- `front` `npm test`: 7 passed. Changed-file lint: 0 errors, 1 existing hook warning in EventDetail. `npm run build`: passed (existing bundle-size warning).
- `back/tests/mysql-capacity.integration.js` against a disposable local MySQL on port 3317: 20 of 20 last-seat races had exactly one winner.
- Running API: anonymous roster and code requests return 401.
- Not yet done: a full click-through in a browser. Rehearse the steps above once before presenting.
