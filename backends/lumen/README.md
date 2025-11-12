# Owapp DM BFF — Lumen

API BFF (Lumen) pour messagerie **DM 1–1** (scénario C hybride).

## Démarrer (dev)

```bash
cd backends/lumen
cp .env.example .env
composer install
php artisan migrate
php -S 0.0.0.0:9000 -t public    # ou: composer run start
```

Endpoints clés :
- `POST /auth/matrix/token`
- `POST /chat/open` (header `x-matrix-access-token` requis)
- `POST /chat/send` (header `x-matrix-access-token` requis)
- `POST /chat/image/upload` (multipart + header token)
- `POST /chat/report`
- `POST /chat/block`
- `POST /chat/admin/redact` (nécessite `MODERATOR_ACCESS_TOKEN`)
