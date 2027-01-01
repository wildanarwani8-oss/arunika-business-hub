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
- Uses a transparent deterministic score: priority high +25 / medium +12 / low +0; overdue deadline +35 / due today +22 / future +8; Founder status revision +30 / waiting decision +20 / approved and ready +18 / approved and in progress +12 / deferred +3; positive estimated surplus +8 / negative estimated surplus +12 / break-even +0.
- Shows up to three next actions with the reasons behind each recommendation. Approved opportunities with follow-up status **Selesai** are excluded from active recommendations; completed work remains in the opportunity list. An honest empty state appears when no active opportunities need recommendations.
- Ties are sorted by opportunity title (Indonesian locale). The score is a prioritization heuristic, not a financial forecast or automated decision.
- Does not mutate opportunity records and does not use external AI, APIs, a backend, or paid services.

## Actual Business Realization (v1.2)
- Records actual revenue and actual cost only after an opportunity is approved and its follow-up status is **Selesai**.
- Calculates actual surplus as actual revenue minus actual cost, with summary totals and per-domain totals.
- Keeps estimated revenue/cost/surplus separate and unchanged; actuals are optional and do not affect the v1.1 recommendation score.
- Legacy opportunities migrate with empty actual fields. Actual revenue and cost must be entered together, each between Rp0 and Rp1 trillion.
- Realization entries are included in activity history and remain in the existing browser-local JSON backup/export/import flow.
- No backend, external API, analytics, paid service, or automatic transaction processing is added.

## Data Safety and Regression Tests
- Safe Loading distinguishes EMPTY, VALID, CORRUPT, and UNAVAILABLE; corrupt or inaccessible storage never silently falls back to normal seed operation.
- Safe Mode prevents ordinary edits while preserving the raw corrupt payload for export when readable.
- Import and reset create a separate local recovery backup or quarantine the raw corrupt payload, then verify the stored copy before continuing.
- Imports reject unknown or missing opportunity statuses; only legacy defaults for missing priority (`medium`) and target date (`empty`) are retained.
- Saves validate the candidate, preserve the prior valid data, write, read back, and validate again before reporting success.
- The automated regression suite currently contains T01-T103, covering data safety/recovery, dashboard and Founder decisions, navigation and domain metrics, follow-up lifecycle, cross-domain reporting, activity history, stable domain IDs, and schema migration.

## Run
Open the repository-root `index.html` in a modern browser, or serve the repository root as a static website (for example, `python -m http.server 8000` from the repository root).

## Important
- Demo data only. No customer data, login, payments, external APIs, analytics, or backend.
- Not connected to the production AINUN CORE.
- Browser-local data stays in the browser/device where it was entered.
- No paid hosting or services are required by this prototype.


## v1.3 Foundation: Stable Domain Identity (CP-01)
- Adds permanent domain identifiers: `creative_content`, `digital_learning`, `business_intelligence`, and `creator_commerce`.
- Keeps the existing human-readable `domain` field for compatibility with v1.2 data and the current UI.
- Legacy opportunities are normalized to the matching permanent `domainId` when loaded or imported.
- Explicit `domainId` values are validated against the legacy display name; mismatches are rejected instead of silently reassigned.
- Newly created opportunities store both `domainId` and the legacy display name.
- This is the first implementation slice of v1.3. Schema versioning, migration orchestration, business-logic separation, storage adapters, host integration, and full QA remain subsequent work.


## v1.3 Schema & Migration (CP-02)
- Introduces top-level `schemaVersion: 1`; all newly saved and normalized states use the current schema.
- Legacy v1.2 browser data without `schemaVersion` is recognized and normalized to schema version 1, including permanent domain IDs and existing opportunity/history fields.
- A recovery backup is created and verified before the migrated state replaces the existing browser-local record.
- The migration verifies the stored result after writing. If backup or migration fails, the original legacy bytes are retained and the app enters Safe Mode rather than continuing with an uncertain state.
- Unknown, future, and invalid schema versions are rejected safely; they are not silently downgraded.
- The existing storage key is retained. No cloud storage, backend, external API, or paid service is introduced.
- Regression coverage T59-T64 validates legacy normalization, current schema acceptance, unsupported versions, backup-before-write, and failure safety.


## v1.3 Business Logic Separation (CP-03)
- Domain metrics, cross-domain metrics, realization calculations, deterministic intelligence recommendations, Founder decision transitions, and follow-up transitions move into `js/business-logic.js`.
- The module owns business rules and state transitions; the HTML layer retains rendering, form interaction, browser storage, and user notifications.
- Domain calculations use permanent domain IDs while preserving compatibility with legacy display-name records.
- Calculations remain deterministic and do not mutate opportunity data; state-changing commands validate transitions before recording history.
- The app remains a standalone static browser prototype. No backend, external API, paid provider, merge, or deployment is introduced.
- Regression coverage T65-T71 checks domain identity, cross-domain calculations, recommendation purity, follow-up transitions, realization validation, Founder decisions, and module loading.


## v1.3 Storage Adapter (CP-04)
- Routes application persistence through the `ArunikaStorageAdapter` boundary instead of calling browser `localStorage` methods from the application data-safety core.
- Defines a small storage contract: `read(key)`, `write(key, value)`, `remove(key)`, and `getStatus()`.
- Ships a browser-local-storage adapter as the only active implementation. Existing primary, recovery, and corrupt-raw keys remain unchanged.
- Keeps backup creation, migration ordering, read-back verification, rollback, quarantine, and Safe Mode orchestration in the application layer, now using the adapter boundary.
- Provides a future host-adapter seam for RENAISSANCE without activating host storage or adding a backend, cloud service, external API, or paid dependency.
- Regression coverage T72-T80 checks the adapter contract, unavailable storage reporting, invalid adapter rejection, decoupling, and preservation of backup, migration, and rollback safeguards.


## v1.3 Host Integration Contract (CP-05)
- Adds `js/integration-contract.js` and a versioned module descriptor: `arunika-business-hub`, module version `1.3.0`, contract version `1.0.0`.
- Host-facing methods: `getModuleInfo()`, `initialize(context)`, `getDashboard()`, `getOpportunities()`, `submitDecision(request)`, `getReports()`, and `shutdown()`.
- The host context must provide `hostId`, `hostVersion`, and an `authorize(permission, resource)` function. The host authorization callback must return boolean `true`; missing, denied, or failed authorization is rejected.
- Permission checks are repeated for initialization, each dashboard/opportunity/report read, every Founder decision submission, and shutdown. ARUNIKA does not accept browser identity or caller-supplied role claims as proof of authorization.
- Read results are defensive copies. Decision submission is limited to approve, defer, and revise actions, validated by the existing business-logic module, blocked in Safe Mode, and persisted through the current storage path.
- Host integration is a contract seam only. No RENAISSANCE endpoint, credentials, authentication implementation, host storage, network call, backend, external API, or paid service is activated.
- The existing standalone ARUNIKA interface remains the default runtime; the host module is not initialized automatically. RENAISSANCE remains responsible for identity, authentication, and permission decisions.
- Regression coverage T81-T90 checks module metadata, initialization validation, per-call authorization, defensive reads, Founder decisions, Safe Mode, shutdown, and standalone compatibility.


## v1.3 Regression & QA (CP-06)
- Adds cross-layer regression checks T91-T100 for the four permanent domain IDs, schema/legacy compatibility, host dashboard aggregation, strict host authorization, fail-closed behavior, report coverage, shutdown authorization, opt-in host initialization, browser-only persistence, and runtime module loading.
- Keeps the existing T01-T90 data-safety, business-rule, storage-adapter, and integration-contract tests in the same CI gate.
- The browser smoke workflow remains a separate end-to-end gate for mobile layout, opportunity creation, Founder decision, follow-up completion, realization entry, and persistence after reload.
- QA acceptance requires both static/data regression and browser automation workflows to pass on the same CP-06 branch head. A green test suite does not authorize merge, deployment, or production integration.


### ARUNIKA v1.3 Final Polish
- Host integration metadata now advertises the same canonical permission identifiers enforced by the contract: `arunika:dashboard:read`, `arunika:opportunities:read`, `arunika:reports:read`, `arunika:decision:submit`, and `arunika:module:shutdown`.
- Host initialization requires an explicit `supportedContractVersions` list containing the module's exact `contractVersion` (`1.0.0`). A missing or unsupported contract version is rejected before authorization or module activation.
- Regression tests T101-T103 cover incompatible hosts, compatible host negotiation, and authorization callback exceptions during initialization and subsequent operations.
- The CP-06 QA document records the final test scope. CI results must be checked against the exact Final Polish commit.
