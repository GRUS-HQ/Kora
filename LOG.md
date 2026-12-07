# Kora — Development Log

## 2026-12-07

### Decided

- Keep the current stack: Vue 3 + Vite + Tailwind on the frontend; Cloudflare Workers + Hono + D1 on the backend.
- Keep the repository public under AGPL-3.0.
- Test the alpha on the local network, on PC and phone.
- Keep `main` at `0846caf`, after the merge of PR #12.
- Realtime, Durable Objects/WebSockets and PWA are out of the alpha.
- `bmi` is computed on the server and never accepted from the client; `junk_intake` is a 0/1 NOT NULL flag; `PATCH` does not change `log_date`; JWT logout is client-side.
- Atomic commits in Conventional Commits, without co-author trailers.
- Frontend split into focused routes: `/` for daily entry, plus dedicated `/history`, `/stats`, `/data` and `/settings` views; the API contract stays unchanged.

### Done

- `daily_logs` CRUD with upsert by `(user_id, log_date)` and record cap (PR #2).
- `weight_logs` CRUD with server-side BMI computation (PR #3).
- `GET /api/stats/summary` with aggregates by period (PR #4).
- JSON/CSV export, CSV templates and partial CSV import (PR #5).
- Vue 3 alpha UI and CI workflow (PR #6).
- Frontend redesign into components and screen polish (PR #7).
- Root package manifest for Tailwind dependencies and repo housekeeping (PR #8).
- Local D1 migration script for the backend (PR #9).
- `sleep_minutes` field on `daily_logs` with server validation and a sleep minutes tile in the frontend (PR #10).
- UI redesign with metric tiles and day ring (PR #11).
- Sleep hours and minutes merged into a single tile (PR #12).
- Modular frontend navigation: top nav on desktop, bottom bar on mobile; history view lists and deletes records from the last 90 days; daily logs can be edited via `/?date=`.
- Dev access over LAN and configurable Vite proxy for the Worker.
- 50 backend tests passing in 6 files; backend typecheck and frontend build clean.

## 2026-12-06

### Decided

- Email+password authentication with HS256 JWT and PBKDF2-SHA256 hashing.
- Stateless logout: the token expires, no server-side blocklist.
- Identical login error for nonexistent email or wrong password.

### Done

- `register`, `login` and `logout` routes, Bearer middleware and auth tests.

## 2026-12-02

### Decided

- Alpha focuses on the daily loop: account, health logging, history, statistics and CSV.
- All D1 queries filter by the authenticated `user_id`; ownership never comes from the client.
- No wearables, OAuth, realtime or PWA in the alpha.
- Metric units (`kg`, `cm`, `ml`) and ISO-8601 dates/timestamps.
- CSV is mandatory; JSON remains as a faithful backup.
- The health check is the only public API and does not expose user data.

### Done

- `docs/ALPHA.md` with scope, validation rules and acceptance checklist.
- Alpha security requirements clarified and PR #1 merged.

## 2026-11-30

### Decided

- Monorepo `backend/` + `frontend/`, 100% Cloudflare free tier.
- Backend on Workers + Hono + D1; frontend on Vue 3 + TypeScript + Vite + Tailwind.
- AGPL-3.0 license; code in English, comments/docs in EN or `pt-PT`.
- Durable Objects/WebSockets planned for beta.

### Done

- Initial backend and frontend scaffold.
- `AGENTS.md`, README, architecture vision, `.gitignore` and LF normalization.
- Root manifest for Tailwind dependencies and initial Kora shell.
