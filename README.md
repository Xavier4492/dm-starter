# DM Starter (Matrix Hybrid)

Self-hosted **direct messages** (1–1) for your site, using **Matrix Synapse** as the server.
Two backend options are provided — **Fastify (TypeScript)** and **Lumen (PHP)** — that handle **writes and moderation**,
while the frontend reads directly from Synapse via `matrix-js-sdk`. Two frontend options are provided — **React** and **plain HTML/JS**.

> Production-minded base: Dockerized Synapse + Postgres, strict env vars, typed/structured backends, ready-to-skin DM UI, and stubs for moderation & quotas.

## What you get

- **infra/**: Docker Compose for **Synapse + Postgres**, starter config & setup script.
- **backends/fastify/**: Fastify TypeScript BFF exposing:
  - `POST /auth/matrixToken` — issues a short-lived Matrix access token for the current user.
  - `POST /chat/open` — ensure a **DM** exists between two users; returns `{ roomId }`.
  - `POST /chat/send` — send **text** or **image** to a DM.
  - `POST /chat/upload` — upload image to Synapse media repository (multipart), returns `mxc://...`.
  - `POST /chat/report` — report a message/eventId.
  - `POST /chat/block` — block another user.
  - `GET /healthz` — health check.
- **backends/lumen/**: Lumen (Laravel‑style) BFF exposing **the same endpoints** (names differ slightly for auth: `/auth/matrix/token`). Uses Eloquent (SQLite by default) for user mapping, reports, and blocks.
- **frontends/react/**: React (Vite, TS) **/messages** page with:
  - DM list (unread count, last message)
  - DM thread, **typing**, **read receipts**
  - Composer (text + image upload)
  - “Contacter le vendeur” flow compatible with `/chat/open`
- **frontends/html/**: Plain HTML/JS version (no build step), using `matrix-js-sdk` UMD and calling the same BFF endpoints.

## Scenario wiring

- **Writes** (open/send/upload/report/block) → go **via backend** for quotas/moderation.
- **Reads** (list/stream) → the frontend **connects directly** to Synapse via `matrix-js-sdk` using a short-lived access token issued by the backend.
- **Auth**: backends provision Matrix users via Synapse **Admin API**, then log-in users to fetch access tokens.

> You can re-use the service code (`MatrixService` in Fastify, `SynapseClient` in Lumen) inside your existing backend if you prefer to port routes instead of running a separate BFF.

---

## Quick start

### 1) Infra (Synapse + Postgres)

- Install Docker & Docker Compose. Copy `.env.example` to `.env` and adjust values.
- Run setup then start:

```bash
cd infra
./setup.sh           # generates Synapse config (first time)
docker compose up -d
```

Synapse client API will be at `http://localhost:8008` by default (adjust `SYNAPSE_BASE_URL`).

### 2) Backends (choose one)

#### A) Fastify (TypeScript)

```bash
cd backends/fastify
cp .env.example .env
# Edit .env to point to your Synapse + secrets
npm install
npm run build
npm run start     # listens on :8080
```

#### B) Lumen (PHP)

```bash
cd backends/lumen
cp .env.example .env
# Edit .env (SYNAPSE_* URLs, ENCRYPTION_KEY, DB_*). For mod tools, set MODERATOR_ACCESS_TOKEN (admin token).
composer install
php artisan migrate
php -S 0.0.0.0:9000 -t public   # dev server on :9000
```

### 3) Frontends (choose one)

#### A) React + Vite

```bash
cd frontends/react
cp .env.example .env          # set VITE_BACKEND_BASE_URL and VITE_MATRIX_BASE_URL
npm install
npm run dev                   # Vite dev on :5173
```

#### B) Plain HTML/JS (no build)

```bash
cd frontends/html
# Edit index.html -> window.OWAPP_CONFIG (HOMESERVER_URL, BFF_URL, APP_HEADERS for dev)
npx serve .                   # or any static server
# opens on http://localhost:3000 by default (depending on the tool)
```

### 4) Open the UI

- React: go to `http://localhost:5173` → the Messages UI.
- HTML: go to your static server URL (e.g. `http://localhost:3000`).

For the “Contacter le vendeur” flow, POST to `/chat/open` from your product code, then navigate `/messages?roomId=...`
(or simply select the conversation in the sidebar).

---

## Detailed Setup

### Create an admin user & get admin access token

After `docker compose up -d` inside `infra/`:

1. Create an admin user:

```bash
docker compose exec synapse register_new_matrix_user -c /data/homeserver.yaml http://localhost:8008 --admin
# Answer prompts: username (e.g. admin), password, make admin = yes
```

2. Login as this admin to fetch an **access token**:

```bash
curl -s -X POST http://localhost:8008/_matrix/client/v3/login   -H 'content-type: application/json'   -d '{ "type": "m.login.password", "identifier": {"type":"m.id.user","user":"@admin:chat.local"}, "password":"YOUR_ADMIN_PASSWORD" }' | jq -r .access_token
```

- Put this token in:
  - **Fastify**: `backends/fastify/.env` → `SYNAPSE_ADMIN_TOKEN=...`
  - **Lumen**: `backends/lumen/.env` → `MODERATOR_ACCESS_TOKEN=...` (used by admin endpoints and initial provisioning)

> You can rotate the token by logging out/in, or create a dedicated service admin account.

### Dev test

Use **one** backend at a time (adjust port and URLs accordingly).

**Fastify example** (port 8080):

```bash
curl -X POST http://localhost:8080/chat/open   -H 'x-user-id: buyer1' -H 'x-user-displayname: Buyer One'   -H 'content-type: application/json'   -d '{ "buyerId": "buyer1", "sellerId": "seller1", "adId": "ad-123" }'
```

**Lumen example** (port 9000):

```bash
# First, obtain matrix token for the acting user via the BFF:
curl -X POST http://localhost:9000/auth/matrix/token   -H 'x-user-id: buyer1' -H 'x-user-name: Buyer One'

# Then open a DM (note: Lumen endpoints expect the Matrix token in header)
curl -X POST http://localhost:9000/chat/open   -H 'x-user-id: buyer1' -H 'x-user-name: Buyer One'   -H 'x-matrix-access-token: <ACCESS_TOKEN_FROM_PREVIOUS_CALL>'   -H 'content-type: application/json'   -d '{ "buyerId": "buyer1", "sellerId": "seller1", "adId": "ad-123" }'
```

The room should appear in the UI; try sending text and uploading an image.

---

## Production notes

- Put Synapse behind your reverse proxy/TLS; set `SYNAPSE_BASE_URL` accordingly (https).
- Disable federation (default here) unless you want interop; you can re-enable later.
- **Backends**:
  - Fastify: replace `backends/fastify/src/middleware/auth.ts` with your real auth (JWT/session).
  - Lumen: replace `backends/lumen/app/Http/Middleware/AuthMiddleware.php` with your real auth/SSO.
- Implement durable storage (e.g., Postgres/MySQL) instead of the in-memory store (Fastify) or default SQLite (Lumen).
- Add rate-limits at the edge and on `/chat/open` and `/chat/send`.
- Consider E2EE later; this starter ships **without** E2EE for operational simplicity.

## License

MIT
