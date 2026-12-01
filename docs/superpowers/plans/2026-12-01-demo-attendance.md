# Demo and attendance implementation plan

> Execute inline with superpowers:executing-plans and test-driven-development.

**Goal:** Deliver the approved demo flow with secure admin routes, safe registration, clickable events and searchable organizer attendance; defer QR work.

**Architecture:** Keep Express/MySQL and React/Vite. Serialize registrations on an event row using one transaction. Use an owner/permission-scoped attendance API and one shared modal. All missing calculations use the configured check-in closing window. Poll displayed attendance every 10 seconds.

**Spec:** User-approved summary and attached “UniPulse Demo Flow & Interactive Attendance Improvements”, with QR explicitly deferred. Six-digit sharing supports display and email; immediate check-in is the implementation default announced in chat. No actual email is sent during verification.

## Global constraints
- Preserve existing uncommitted work and current visual style. Work in this user-provided checkout; do not move or commit unrelated changes.
- No database mutations against configured/live data during tests. Use isolated fixtures; integration test is opt-in against a dedicated test database.
- Registration requires approval, a future event, a non-owner attendee and available capacity.
- Profiles in attendance are limited to safe fields and scoped to authorized event managers.
- Existing QR code is left untouched; new demo navigation uses six-digit check-in.

## Review focus
- Two independent connections competing for one seat: exactly one insert.
- Students/other organizers cannot retrieve rosters, profiles or codes through direct URLs/API calls.
- End-of-window boundary agrees across cleanup, history, counts and check-in.
- Failed ancillary badge/log/email calls never misreport a committed registration.
- Nested card buttons, modal focus, async refresh and repeated confirmation clicks behave correctly.

## Task 1: Registration and attendance API
- [x] Add failing behavior tests for capacity transaction rollback/validation, permissions and status boundaries.
- [x] Implement locked registration in registrations.repository.js and use it from the service.
- [x] Add shared attendance window/status helpers; align cleanup and history.
- [x] Add roster counts, safe attendee profile and protected six-digit display/email routes.
- [x] Run backend tests; add opt-in real MySQL concurrency verification.

## Task 2: User experience
- [x] Guard /admin and /admin/* explicitly and remove privileged fallback labels.
- [x] Add accessible shared dialog, confirmation and wide attendance modal with search/filter/profile.
- [x] Add confirmation and capacity feedback to event details; make cards/rows accessible and clickable.
- [x] Display organizer counts and refresh them; add six-digit check-in page and sharing controls.
- [x] Run frontend tests, lint and production build.

## Task 3: Review and demo handoff
- [x] Review implementation and correct findings.
- [x] Update demo checklist with current behavior and test limitations.
- [x] Record final commands/results and deliver concise summary.

## Execution ledger
- Ruling: User explicitly requested implementation in the existing workspace with extensive uncommitted fixes; preserve those and work in place. No branch/commit or repeated design approval needed.
- Ruling: Inline attendee profile avoids expanding public-profile access or leaving the attendance popup.
- Ruling: QR changes deferred; six-digit display/email supported. Email check-in records attendance immediately, as announced.
- Preflight: Task 2 consumes Task 1 roster `{ event, summary, attendees }`, scoped profile and code-sharing responses. Polling never sends email.
