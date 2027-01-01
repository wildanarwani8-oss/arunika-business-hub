# ARUNIKA v1.3 CP-06 Regression & QA

## Purpose
Verify that CP-01 through CP-05 work together without regressing standalone ARUNIKA, damaging browser-local data, or activating an unapproved host connection.

## Scope and evidence
| Area | Existing coverage | CP-06 cross-check |
|---|---|---|
| Data safety and recovery | T01-T19, T36-T64 | T92 schema and legacy compatibility |
| Existing business UI and workflows | T20-T58 | Browser smoke workflow |
| Domain identity and business logic | T55-T71 | T91 all four stable domain IDs |
| Browser storage adapter | T72-T80 | T99 browser-only persistence |
| Host integration boundary | T81-T90 | T93-T103 dashboard, reports, strict authorization, fail-closed, shutdown, opt-in, explicit contract-version compatibility |
| Runtime module wiring | Existing static checks | T100 module presence and load order |

## Acceptance gates
1. Static validation and the complete Node regression suite pass on the CP-06 head commit.
2. Browser automation passes on that same head commit.
3. Existing standalone workflow remains available; host integration is not auto-initialized.
4. No cloud/backend/provider, external API, credentials, or production RENAISSANCE connection is introduced.
5. No merge, deployment, release, or main-branch change occurs under this checkpoint.

## Test inventory
- T01-T90: existing data safety, business behavior, schema migration, storage adapter, and host contract regression suite.
- T91-T103: cross-layer regression checks introduced by CP-06 and Final Polish.
- Browser smoke: mobile viewport, opportunity create/persist, Founder approval, follow-up start/complete, actual realization, and reload persistence.

## Status
Final Polish adds explicit host contract-version negotiation, canonical permission identifiers, and fail-closed authorization exception tests. Static validation and browser automation must pass on the Final Polish head commit before this checkpoint is considered complete. No host connection is activated by these changes.
