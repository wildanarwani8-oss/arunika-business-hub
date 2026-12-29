# ARUNIKA Business Hub

Standalone, mobile-first Indonesian prototype for ARUNIKA.

## Scope
- Four simulated business domains: Creative Content Services, Digital Learning, Business Intelligence, and Creator Commerce.
- Opportunity capture with priority (high/medium/low), optional target dates, overdue indicators, and priority/deadline sorting.
- Opportunity dashboard summary by priority and overdue count.
- Founder decisions (approve, request revision with required note, defer).
- Revenue, cost, and estimated surplus.
- Activity history, browser-local persistence, JSON export/import, and demo reset.

## Business Pipeline & Founder Decision Center (v0.8.0)\n- Dashboard status counts for waiting, approved, revision requested, and deferred opportunities, with direct filtered navigation.\n- Follow-up list highlights pending decisions, revision requests, and overdue opportunities.\n- Dedicated Founder Decision Center shows financial estimates and supports approve, request revision with a required note, or defer.\n- Structured decision history stores opportunity ID/title snapshots and revision notes while preserving legacy `{at,text}` records.\n- Uses the existing browser-local state and storage key; no duplicate opportunity store or backend.\n\n## Data Safety (v0.7.0)
- Safe Loading distinguishes EMPTY, VALID, CORRUPT, and UNAVAILABLE; corrupt or inaccessible storage never silently falls back to normal seed operation.
- Safe Mode prevents ordinary edits while preserving the raw corrupt payload for export when readable.
- Import and reset create a separate local recovery backup or quarantine the raw corrupt payload, then verify the stored copy before continuing.
- Imports reject unknown or missing opportunity statuses; only legacy defaults for missing priority (`medium`) and target date (`empty`) are retained.
- Saves validate the candidate, preserve the prior valid data, write, read back, and validate again before reporting success.
- Regression coverage includes T01-T16, including corrupt storage, quota failures, backup verification, recovery, and legacy migration.

## Run
Open `index.html` in a modern browser, or serve the `arunika/` directory as a static website.

## Important
- Demo data only. No customer data, login, payments, external APIs, analytics, or backend.
- Not connected to the production AINUN CORE.
- Browser-local data stays in the browser/device where it was entered.
- This folder is isolated from the repository root experience.
- No paid hosting or services are required by this prototype.
