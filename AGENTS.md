# AGENTS.md

## Project Overview
**Kora** is a public, open-source (AGPL-3.0) personal health basics tracker structured as a monorepo (`backend/` and `frontend/`), running 100% on Cloudflare's free tier.

## Tech Stack
- **Frontend:** Vue 3 (Composition API + `<script setup>`), TypeScript, Vite, Tailwind CSS, PWA (hosted on Cloudflare Pages).
- **Backend:** Cloudflare Workers, TypeScript, Hono, WebSockets via Durable Objects, JWT Authentication (Web Crypto API).
- **Database:** Cloudflare D1 (SQLite).

## Coding & Language Conventions
- **Code language:** All code identifiers (variables, functions, classes, database columns, files) must be in English.
- **Comments & User-facing text:** Developer comments and documentation in English or European Portuguese (`pt-PT`). UI supports both `pt-PT` and `en` via i18n dictionaries.
- **Git commits:** Atomic, granular commits following Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).

## Mandatory Architecture & Security Rules
1. **Strict Tenant Isolation:** Every SQL query executed on Cloudflare D1 MUST filter by the authenticated `user_id`. No user may ever access another user's records.
2. **Scoped Real-Time Sync:** WebSocket rooms in Durable Objects must be keyed strictly by `user_id` so updates only reach active sessions of the same account.
3. **Zero-Cost Guardrails:** Enforce configurable environment variables (`MAX_USERS`, `MAX_RECORDS_PER_USER`, `MAX_IMPORT_SIZE_KB`) and store text/numeric data only (no binary/image storage).

## Git Workflow
- **Never commit or push directly to `main`**, even if explicitly instructed to do so. Always create a feature branch, commit there, and open a PR.