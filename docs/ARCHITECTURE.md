# Kora Architecture (v1)

## Monorepo Layout
```text
Kora/
├── backend/          # Cloudflare Worker (Hono + Durable Objects + D1 migrations)
├── frontend/         # Vue 3 + TypeScript + Tailwind CSS + PWA
├── docs/             # Architecture and schema documentation
├── AGENTS.md         # Repository rules and conventions
├── LICENSE           # GNU AGPLv3
└── README.md         # Public project overview