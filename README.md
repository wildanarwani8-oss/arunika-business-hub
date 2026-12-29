# ARUNIKA Business Hub

Standalone, mobile-first Indonesian prototype for ARUNIKA.

## Scope
- Four simulated business domains: Creative Content Services, Digital Learning, Business Intelligence, and Creator Commerce.
- Opportunity capture with priority (high/medium/low), optional target dates, overdue indicators, and priority/deadline sorting.
- Opportunity dashboard summary by priority and overdue count.
- Founder decisions (approve, request revision with required note, defer).
- Revenue, cost, and estimated surplus.
- Activity history, browser-local persistence, JSON export/import, and demo reset.

## Business Pipeline & Founder Decision Center (v0.8.1)
- Dashboard status counts for waiting, approved, revision requested, and deferred opportunities, with direct filtered navigation.
- Follow-up list highlights pending decisions, revision requests, and overdue opportunities.
- Dedicated Founder Decision Center shows financial estimates and supports approve, request revision with a required note, or defer.
- Domain-level opportunity summaries show status counts, estimated revenue, cost, total surplus, and approved surplus.
- Cross-domain dashboard compares active, approved, and deferred opportunities across all four domains.
- Follow-up workflow supports starting and completing approved work, resubmitting revisions, and reactivating deferred opportunities.
- Activity history supports search and category filters, summary counts, and opportunity-linked create/edit/delete/decision/follow-up events.
- Structured history preserves compatibility with legacy `{at,text}` records.
- Uses the existing browser-local state and storage key; no duplicate opportunity store or backend.

## Dynamic Intelligence (v1.1)
- Replaces fixed recommendation tips with local, data-driven recommendations from the existing opportunity list.
- Uses a transparent deterministic score based on priority, deadline, Founder decision/follow-up status, and estimated surplus.
- Shows up to three next actions with the reasons behind each recommendation; displays an honest empty state when no opportunities exist.
- Does not mutate opportunity records and does not use external AI, APIs, a backend, or paid services.

## Data Safety and Regression Tests
- Safe Loading distinguishes EMPTY, VALID, CORRUPT, and UNAVAILABLE; corrupt or inaccessible storage never silently falls back to normal seed operation.
- Safe Mode prevents ordinary edits while preserving the raw corrupt payload for export when readable.
- Import and reset create a separate local recovery backup or quarantine the raw corrupt payload, then verify the stored copy before continuing.
- Imports reject unknown or missing opportunity statuses; only legacy defaults for missing priority (`medium`) and target date (`empty`) are retained.
- Saves validate the candidate, preserve the prior valid data, write, read back, and validate again before reporting success.
- The complete automated regression suite currently contains T01-T42, covering data safety/recovery, dashboard and Founder decisions, navigation and domain metrics, follow-up lifecycle, cross-domain reporting, and activity history.

## Run
Open the repository-root `index.html` in a modern browser, or serve the repository root as a static website (for example, `python -m http.server 8000` from the repository root).

## Important
- Demo data only. No customer data, login, payments, external APIs, analytics, or backend.
- Not connected to the production AINUN CORE.
- Browser-local data stays in the browser/device where it was entered.
- No paid hosting or services are required by this prototype.
