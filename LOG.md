# Kora — Development Log

## 2026-12-07

### Decidido

- Manter a stack atual: Vue 3 + Vite + Tailwind no frontend; Cloudflare Workers + Hono + D1 no backend.
- Manter o repositório público sob AGPL-3.0.
- Testar o alpha na rede local, no PC e no telemóvel.
- Manter a `main` em `065b9a7`, após o merge do PR #7.
- Realtime, Durable Objects/WebSockets e PWA ficam fora do alpha.
- `bmi` é calculado no servidor e nunca aceite do cliente; `junk_intake` é um flag 0/1 NOT NULL; `PATCH` não altera `log_date`; logout JWT é client-side.
- Commits atómicos em Conventional Commits, sem trailers de co-autoria.

### Feito

- `daily_logs` CRUD com upsert por `(user_id, log_date)` e cap de registos (PR #2).
- `weight_logs` CRUD com cálculo de IMC no servidor (PR #3).
- `GET /api/stats/summary` com agregados por período (PR #4).
- Export JSON/CSV, templates CSV e import CSV parcial (PR #5).
- UI alpha Vue 3 e workflow de CI (PR #6).
- Redesign do frontend em componentes e polish dos ecrãs (PR #7).
- Acesso dev via LAN e proxy Vite configurável para o Worker.
- 50 testes backend a passar em 6 ficheiros; typecheck backend e build frontend limpos.

## 2026-12-06

### Decidido

- Autenticação email+password com JWT HS256 e hashing PBKDF2-SHA256.
- Logout stateless: o token expira, sem blocklist no servidor.
- Erro de login idêntico para email inexistente ou password errada.

### Feito

- Rotas `register`, `login` e `logout`, middleware Bearer e testes de auth.

## 2026-12-02

### Decidido

- Alpha foca o loop diário: conta, registo de saúde, histórico, estatísticas e CSV.
- Todas as queries D1 filtram pelo `user_id` autenticado; ownership nunca vem do cliente.
- Sem wearables, OAuth, realtime ou PWA no alpha.
- Unidades métricas (`kg`, `cm`, `ml`) e datas/timestamps em ISO-8601.
- CSV obrigatório; JSON mantém-se como backup fiel.
- O health check é a única API pública e não expõe dados de utilizadores.

### Feito

- `docs/ALPHA.md` com âmbito, regras de validação e checklist de aceitação.
- Requisitos de segurança do alpha clarificados e PR #1 integrado.

## 2026-11-30

### Decidido

- Monorepo `backend/` + `frontend/`, 100% Cloudflare free tier.
- Backend em Workers + Hono + D1; frontend em Vue 3 + TypeScript + Vite + Tailwind.
- Licença AGPL-3.0; código em inglês, comentários/docs em EN ou `pt-PT`.
- Durable Objects/WebSockets ficam planeados para beta.

### Feito

- Scaffold inicial de backend e frontend.
- `AGENTS.md`, README, visão de arquitetura, `.gitignore` e normalização LF.
- Manifesto raiz para dependências Tailwind e shell inicial Kora.
