# Kora Alpha Scope

This document defines the minimum useful scope for the first alpha of Kora.

The alpha goal is to prove the core daily loop: a user can create an account, log basic health data quickly — including past days — review statistics, and move data in/out via CSV — with strict per-user isolation.

## Context and constraints

- The repository is public on GitHub since day zero. The deployed alpha must therefore be treated as public-facing software, even if the user base stays small.
- All alpha data is entered manually by the user, or derived from manually entered data through formulas/calculations. There are no wearables, OAuth providers, or external health APIs in alpha.
- CSV import/export is required in alpha. JSON export is also kept as a full-fidelity backup format.
- Metric units only: `kg`, `cm`, `ml`.
- Dates and timestamps are stored as ISO-8601 text.
- No binary/image data is stored.

## Security note for a public repo

- This document describes the intended alpha specification, not implemented guarantees. A feature is not considered complete until the acceptance checklist passes.
- Tenant isolation is a per-query server-side requirement for all current and future endpoints: every D1 query must be scoped by the authenticated owner identifier, and ownership is never read from the client. This is a guarantee about each query, not a middleware that new routes can bypass; this stack does not rely on Firestore-style rules or App Check.
- Field names, endpoint paths, and CSV columns are public API/file-format specifications needed by contributors, importers, and exporters; they are not secrets, and security does not depend on hiding them.
- No real health data, tokens, credentials, or account identifiers may appear in examples or fixtures.
- The only intentionally public API surface is the health check; it returns service status only and no user data, counts, internal IDs, or configuration.

## Current implementation status

- Implemented: monorepo scaffold, D1 schema migrations `0001` + `0002` (alpha `daily_logs` columns and `UNIQUE(user_id, log_date)`), a minimal public health check, email+password auth with JWT (PBKDF2-SHA256 hashing, `Authorization: Bearer`), `daily_logs` CRUD with upsert by `(user_id, log_date)`, `weight_logs` CRUD with server-side BMI, `GET /api/stats/summary` period aggregates (default window: last 30 days), JSON/CSV export (`/api/export`), CSV templates and partial CSV import (`/api/import`), the global `MAX_RECORDS_PER_USER` and `MAX_IMPORT_SIZE_KB` guardrails, Vitest coverage for auth, isolation, guardrails, and transfer, a Vue 3 frontend with login/register, a focused `/` entry view (daily log upsert with date picker for backfill, plus weight logging), dedicated `/history` (browse and delete records), `/stats`, `/data` (CSV/JSON transfer) and `/settings` views, pt-PT/en i18n dictionaries, Vue Router with auth guard and top/bottom navigation, a typed API client with Bearer auth and 401 handling, a Vite dev proxy to the Worker, and a GitHub Actions CI workflow (backend typecheck+tests, frontend build).
- Not implemented yet: realtime sync, PWA installability, and the remaining alpha screens as dedicated routes (`/history`, `/settings`).
- Closed decisions: `bmi` is computed server-side on write and persisted in `weight_logs.bmi` (never accepted from clients, never exported to CSV); `PATCH /api/daily-logs/:id` cannot change `log_date`; `POST /api/daily-logs` updates only the fields sent; `junk_intake` is a NOT NULL 0/1 flag; JWT logout is client-side only (stateless tokens, no blocklist); CSV export with `module=all` emits sectioned CSV (`# module=` markers); weight CSV duplicates are exact `measured_at` + `weight_kg` matches counted as skipped.
- Every security statement in this document is therefore an alpha requirement to verify, not a current guarantee.

## Target users

- Alpha cohort: the project owner and a very small group of trusted testers.
- Registration is still capped by the configured user limit (currently 30).
- Because the repo and deployment are public, registration abuse is a known risk; an invite-only mode can be added later if needed.

## Alpha success criteria

A user can:

1. Register and log in.
2. Log data for today **or for any past date** (backfill after several inactive days).
3. Record daily metrics: wake time, sleep, exercise, study, steps, junk food/drink intake, screen time, water, energy, and notes.
4. Record body weight and see derived values such as BMI.
5. View a "Today" dashboard.
6. View a statistics zone with aggregates and simple charts for a selected period.
7. Edit or delete their own records.
8. Export their data as JSON and as CSV.
9. Import previously exported CSV files.
10. Use the app from a desktop or mobile browser.

## In scope

### Authentication and isolation

- Email + password registration.
- Login and logout.
- JWT-based sessions.
- Every database query — current or future — is filtered by the authenticated `user_id` on the server; ownership is never read from the client.
- Tests covering cross-user access prevention.

### Daily log module

`daily_logs` remains the central daily summary table. The alpha expands it to cover the manually tracked metrics.

Proposed fields for `daily_logs`:

| Field | Type | Meaning |
|---|---|---|
| `log_date` | TEXT | Calendar day being described (`YYYY-MM-DD`). One record per user per day. |
| `wake_time` | TEXT | Local wake time on `log_date` (`HH:MM`). |
| `sleep_hours` | REAL | Sleep duration (whole/fractional hours) reported for that day/night. |
| `sleep_minutes` | INTEGER | Optional extra sleep minutes (0–59); total sleep is `sleep_hours + sleep_minutes / 60`. |
| `sleep_quality` | INTEGER | Optional subjective score. |
| `energy_level` | INTEGER | Optional subjective score. |
| `water_ml` | INTEGER | Total water intake for the day. |
| `exercise_min` | REAL | Total exercise duration in minutes. |
| `study_min` | REAL | Total study duration in minutes. |
| `steps` | INTEGER | Total steps for the day. |
| `screen_hours` | REAL | Total screen time across all devices/screens. |
| `junk_intake` | INTEGER | `1` if the user ate or drank junk food/drink that day, else `0`. |
| `notes` | TEXT | Free-text notes. |
| `created_at` / `updated_at` | TEXT | Audit timestamps. |

Proposed schema migration: `backend/migrations/0002_alpha_daily_metrics.sql`

- Add the new columns above to `daily_logs`.
- Add `UNIQUE(user_id, log_date)` so the daily log behaves as an upsertable daily summary.
- Keep weight as a separate module; BMI stays derived from `weight_logs.weight_kg` and `users.height_cm`.

### Backfill past days

- The UI must allow choosing any past `log_date`, not only today.
- A user must be able to go several days without logging and then fill in each missed day afterwards.
- `POST /api/daily-logs` should behave as an upsert keyed by `(user_id, log_date)`.
- CSV import is the fast path for bulk backfill; the manual form is the precise path for corrections.

### Weight module

Based on `weight_logs`:

- Create weight entries.
- List weight history.
- Edit and delete entries.
- Show the latest weight on the dashboard.
- Derive BMI when `users.height_cm` is available.

### Dashboard: "Today"

The home screen should answer "how am I doing today?" at a glance:

- Latest weight and BMI when available.
- Today's or most recent daily log values: wake time, sleep, water, energy, exercise, study, steps, screen hours, junk intake.
- Clear empty states when today has not been logged yet.
- Quick actions to create or update today's record and to jump to a past date.

### History

- Date-based list of daily logs and weight entries.
- Simple period filters.
- No advanced analytics in alpha, but the data must be complete enough to power the statistics zone.

### Statistics zone

A dedicated `/stats` screen is required.

Minimum aggregates for a selected period:

- Average and total sleep hours.
- Average water intake.
- Total steps.
- Total exercise minutes.
- Total study minutes.
- Total screen hours.
- Count of days with `junk_intake = 1`.
- Latest weight, minimum, maximum, average, and change across the period.
- Optional derived totals such as exercise + study + screen time per day/week.

Visualization requirements:

- Simple tables and lightweight charts are enough for alpha.
- Prefer dependency-free SVG/CSS visualizations first; add a chart library only if it clearly reduces complexity.
- Period selector: last 7 days, last 30 days, and custom range if simple to implement.

### CSV import/export

Required in alpha.

Export:

- `GET /api/export?format=json` — full-fidelity JSON backup of the user's data.
- `GET /api/export?format=csv&module=daily_logs|weight_logs|all` — spreadsheet-friendly CSV.

Import:

- `POST /api/import/csv` accepts CSV uploads for `daily_logs` and `weight_logs`.
- A downloadable CSV template per module must be available.
- Imports must validate dates, numeric ranges, and enum-like fields server-side.
- Row-level errors must be reported clearly; valid rows may be imported while invalid rows are rejected.
- The configured import size limit must be enforced.
- `daily_logs` import upserts by `(user_id, log_date)`; `weight_logs` import appends entries and reports duplicates only when an exact natural match already exists.

Proposed CSV columns:

```text
daily_logs.csv:
log_date,wake_time,sleep_hours,sleep_minutes,sleep_quality,energy_level,water_ml,exercise_min,study_min,steps,screen_hours,junk_intake,notes

weight_logs.csv:
measured_at,weight_kg,note
```

`bmi` is never imported; it is always derived.

### Internationalization

- Use an i18n dictionary approach from the start.
- Translate the alpha screens.
- Supported locales remain `pt-PT` and `en`.

### Responsive web app

- Mobile-first responsive layout.
- Must work in a normal mobile browser.
- Installable PWA behavior is nice-to-have, not required for alpha.

## Out of scope for alpha

These features remain planned, but should not block the alpha:

- Real-time multi-device sync via Durable Objects and WebSockets.
- Wearables or external health API integrations.
- OAuth/external connections.
- Physical activities module beyond the manual `exercise_min` field.
- Vital signs module.
- Clinical notes module.
- Notifications or reminders.
- Social or sharing features.
- Password reset flows, unless needed during testing.
- Invite-only registration, unless public signup becomes a problem.

## Proposed API surface

Draft endpoints for the alpha:

```text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout

GET    /api/daily-logs?from=YYYY-MM-DD&to=YYYY-MM-DD
POST   /api/daily-logs
PATCH  /api/daily-logs/:id
DELETE /api/daily-logs/:id

GET    /api/weight-logs?from=YYYY-MM-DD&to=YYYY-MM-DD
POST   /api/weight-logs
PATCH  /api/weight-logs/:id
DELETE /api/weight-logs/:id

GET    /api/stats/summary?from=YYYY-MM-DD&to=YYYY-MM-DD

GET    /api/export?format=json|csv&module=all|daily_logs|weight_logs
POST   /api/import/csv
```

All endpoints except auth registration/login must require a valid JWT and derive `user_id` from the token — never from the request body.

## Data and validation rules

- `daily_logs`: upsert by `(user_id, log_date)`.
- `weight_logs`: append-only entries with `measured_at`; edits/deletes are explicit operations.
- Validate all user input server-side.
- Enforce the configured zero-cost guardrails with safe finite defaults: user cap, per-user record cap, and import size cap. The alpha must not run with these limits disabled, and this document does not define a bypass.
- Derived values such as BMI must be calculated server-side or with a shared validated formula, never trusted from the client.

## Frontend shape

Implemented alpha screens:

- `/login` (register is a mode of the same screen)
- `/` — focused entry view: fill/update the day's basic data (daily log with date picker, weight)
- `/history` — browse and delete records from the last 90 days; editing a daily log jumps back to `/?date=`
- `/stats` — period aggregates
- `/data` — CSV/JSON import and export
- `/settings` — account and language preferences

Recommended frontend structure:

- Vue Router for navigation.
- A small API client wrapper for authenticated requests.
- Lightweight state management only if needed; avoid adding Pinia before it is clearly necessary.
- i18n dictionaries colocated by feature or locale.
- Date picker must support past dates for backfill.

## Open decisions

These are the proposed defaults for alpha; they can be changed before implementation starts:

- `junk_intake` is a single boolean-style flag covering both food and drink; it can be split later if stats need that granularity.
- `wake_time` is local time on `log_date`; sleep is reported as `sleep_hours` plus optional `sleep_minutes` (0–59) for that day/night.
- Stats are computed on demand from raw rows; no materialized aggregates in alpha.
- CSV import is upsert-based for `daily_logs` and append-based for `weight_logs`.
- PWA installability is deferred, but the layout must be responsive.
- Realtime sync is deferred to beta.

## Alpha acceptance checklist

- [ ] User can register and log in.
- [ ] User can create, edit, and delete `daily_logs` for any past or current date.
- [ ] User can backfill several missed days manually and/or via CSV.
- [ ] `daily_logs` captures wake time, sleep, exercise, study, steps, screen hours, junk intake, water, energy, and notes.
- [ ] User can create, edit, and delete `weight_logs`.
- [ ] BMI is derived correctly when height is available.
- [ ] Dashboard shows the latest relevant values.
- [ ] `/stats` shows period aggregates and simple charts.
- [ ] JSON export returns only the authenticated user's data.
- [ ] CSV export produces valid files for `daily_logs` and `weight_logs`.
- [ ] CSV import validates rows, reports errors, and respects the configured import size limit.
- [ ] All list/detail/update/delete queries filter by `user_id`.
- [ ] Cross-user access tests pass.
- [ ] Frontend builds successfully.
- [ ] Backend tests pass.

## Beta candidates

After alpha validation, the next likely scope is:

- Durable Object rooms keyed by `user_id`.
- WebSocket sync for open sessions.
- Vital signs and clinical notes modules.
- Richer activities tracking.
- PWA installability and offline-tolerant UX.
- External connections / OAuth providers.
- Notifications or reminders.
- Invite-only registration if needed.
- More advanced trend analytics.
