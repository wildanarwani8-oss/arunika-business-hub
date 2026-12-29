# ARUNIKA Business Hub

Standalone, mobile-first Indonesian prototype for ARUNIKA.

## Scope
- Four simulated business domains: Creative Content Services, Digital Learning, Business Intelligence, and Creator Commerce.
- Opportunity capture with priority (high/medium/low), optional target dates, overdue indicators, and priority/deadline sorting.
- Opportunity dashboard summary by priority and overdue count.
- Founder decisions (approve, request revision with required note, defer).
- Revenue, cost, and estimated surplus.
- Activity history, browser-local persistence, JSON export/import, and demo reset.

## Data Safety (v0.7.0)\n- Safe Loading distinguishes EMPTY, VALID, CORRUPT, and UNAVAILABLE; corrupt or inaccessible storage never silently falls back to normal seed operation.\n- Safe Mode prevents ordinary edits while preserving the raw corrupt payload for export when readable.\n- Import and reset create a separate local recovery backup or quarantine the raw corrupt payload, then verify the stored copy before continuing.\n- Imports reject unknown or missing opportunity statuses; only legacy defaults for missing priority (`medium`) and target date (`empty`) are retained.\n- Saves validate the candidate, preserve the prior valid data, write, read back, and validate again before reporting success.\n- Regression coverage includes T01-T16, including corrupt storage, quota failures, backup verification, recovery, and legacy migration.\n\n## Run
Open `index.html` in a modern browser, or serve the `arunika/` directory as a static website.

## Important
- Demo data only. No customer data, login, payments, external APIs, analytics, or backend.
- Not connected to the production AINUN CORE.
- Browser-local data stays in the browser/device where it was entered.
- This folder is isolated from the repository root experience.
- No paid hosting or services are required by this prototype.
