# DM Starter (Matrix Hybrid)

Self-hosted **direct messages** (1–1) for your site, using **Matrix Synapse** as the server and a **React** page as UI.
Back-end is a **Fastify (TypeScript)** “BFF” that handles **writes** and **moderation**, while the frontend **reads** directly from Synapse via `matrix-js-sdk`.

> Production-minded base: Dockerized Synapse + Postgres, strict env vars, typed backend, simple React DM page, and stubs for moderation & quotas.

## What you get
- **infra/**: Docker Compose for **Synapse + Postgres**, starter config & setup script.
- **backend/**: Fastify TypeScript service exposing:
  - `POST /chat/open` — ensure DM exists between two users, returns `roomId`.
  - `POST /chat/send` — send text or image to a DM (via Matrix Client API).
  - `POST /chat/upload` — upload image to Synapse media repository (multipart), returns `mxc://...`.
  - `POST /chat/report` — report a message/eventId.
  - `POST /chat/block` — block another user.
  - `GET /healthz` — health check.
- **frontend/**: React (Vite, TS) **/messages** page with:
  - DM list (non lus, dernier message)
  - DM thread, **typing**, **read receipts**
  - Composer (texte + upload image)
  - Button “Contacter le vendeur” flow compatible with `/chat/open`

## Scenario C (hybrid) wiring
- **Writes** (open/send/upload/report/block) → go **via backend** for quotas/moderation.
- **Reads** (list/stream) → the frontend **connects directly** to Synapse via `matrix-js-sdk` using a short-lived access token issued by the backend.
- **Auth**: backend provisions Matrix users using the Synapse **Admin API**, then logs-in the user to fetch an access token (password is derived from your `MATRIX_USER_SECRET`).

> You can re-use the **backend/src/lib/ChatService.ts** in your own backend and only port `routes/chat.ts` if preferred.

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

### 2) Backend (Fastify, TS)
```bash
cd backend
cp .env.example .env
# Edit .env to point to your Synapse + secrets
npm install
npm run build
npm run start
```

### 3) Frontend (React + Vite)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev         # local dev server
```

### 4) Open the UI
- Go to `http://localhost:5173` (Vite dev) → the Messages UI.
- For the “Contacter le vendeur” flow, POST to `/chat/open` from your product code, then navigate `/messages?roomId=...`

## Production notes
- Put Synapse behind your reverse proxy/TLS; set `SYNAPSE_BASE_URL` accordingly (https).
- Disable federation (default here) unless you want interop; you can re-enable later.
- Consider using your **own DB** for durable storage (implement `IStorage` instead of the in-memory store).
- Use your Auth (JWT/session) in `backend/src/middleware/auth.ts` (stub provided).

## License
MIT

## Detailed Setup

### Create an admin user & get admin access token
After `docker compose up -d` inside `infra/`:

1. Create an admin user:
```bash
docker compose exec synapse register_new_matrix_user -c /data/homeserver.yaml http://localhost:8008 --admin
# Answer prompts: username (e.g. admin), password, make admin = yes
```

2. Login as this admin to fetch an **access token** (used as `SYNAPSE_ADMIN_TOKEN`):
```bash
curl -s -X POST http://localhost:8008/_matrix/client/v3/login \
  -H 'content-type: application/json' \
  -d '{ "type": "m.login.password", "identifier": {"type":"m.id.user","user":"@admin:chat.local"}, "password":"YOUR_ADMIN_PASSWORD" }' | jq .access_token
```
Copy that value into `backend/.env` as `SYNAPSE_ADMIN_TOKEN`.

> You can rotate the token by logging out/in, or create a dedicated service admin account.

### Dev test

1. Start backend and frontend as above.
2. Open `http://localhost:5173`. Use the floating dev box to set identities (e.g. buyer1, seller1).
3. In another terminal, create the DM:
```bash
curl -X POST http://localhost:8080/chat/open \
  -H 'x-user-id: buyer1' -H 'x-user-displayname: Buyer One' \
  -H 'content-type: application/json' \
  -d '{ "buyerId": "buyer1", "sellerId": "seller1", "adId": "ad-123" }'
```
4. The room should appear in the left column; send text and images.
5. Try reporting/blocking via APIs.

### Security & Production hardening
- Put Synapse behind TLS (reverse proxy) and restrict Admin API to private network.
- Replace `backend/src/middleware/auth.ts` with your real auth/JWT.
- Implement a durable `IStorage` (Postgres) instead of in-memory.
- Add rate-limits (Fastify plugins or at edge) on `/chat/open` and `/chat/send`.
- Consider encryption (E2EE) later; this starter ships **without** E2EE for operational simplicity.

