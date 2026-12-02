# Kora

Personal health basics tracker built with **Vue 3**, **Cloudflare Workers**, **D1**, and **Durable Objects**.

> **Note:** This repository is at day zero. Architecture and core features are currently being designed and implemented.

## What is Kora?

Kora is a lightweight, web-first application designed to track and organize everyday health essentials (such as body weight, sleep, hydration, physical activity, vital signs, and clinical notes) from any device with a browser.

Each user account is designed to be strictly isolated at the API and query levels, keeping personal health records private. Real-time synchronization across multiple open sessions (e.g., desktop and mobile) is a planned goal and is not implemented yet.

## Why this project exists

Most health tracking tools are either locked behind subscriptions, tied to a specific mobile ecosystem, or bloated with social features and unnecessary complexity. Kora aims to solve a simple, practical need:

- **Device independence:** Accessible from any computer or smartphone, personal or borrowed, without mandatory app store installs.
- **Data ownership & privacy:** Clear relational storage with strict per-user isolation and straightforward file imports/exports.
- **Hands-on engineering:** A practical project to explore **Vue 3** alongside a **Cloudflare Workers**, **D1**, and **Durable Objects** architecture.

## How it is built (AI-assisted, human-driven)

This project is developed **with** AI, not **by** AI.

AI tools serve as a technical assistant to speed up boilerplate, explore edge cases, and validate ideas, while all architectural decisions, data modeling, security rules, and final code reviews are designed, understood, and controlled by the developer.

## Planned Architecture & Roadmap

The first alpha scope is defined in [docs/ALPHA.md](docs/ALPHA.md).

- [ ] Project setup (`backend` in Cloudflare Workers + D1, `frontend` in Vue 3 + TypeScript)
- [ ] User authentication and strict per-user data isolation (`user_id`)
- [ ] Core health logs (daily metrics, vital signs, and clinical notes)
- [ ] Real-time multi-device sync via WebSockets
- [ ] Bilingual UI (`pt-PT` and `en`) and PWA support
- [ ] Structured file import/export (CSV/JSON)

## Tech Stack

- **Frontend:** Vue 3, TypeScript, Vite, Tailwind CSS, PWA (Cloudflare Pages)
- **Backend:** Cloudflare Workers, TypeScript, Hono (API routing), Durable Objects (WebSockets), JWT Authentication
- **Database:** Cloudflare D1 (SQLite)

## License

This project is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**. See the [LICENSE](LICENSE) file for details.