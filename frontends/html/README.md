# Owapp DM Front (HTML)

Frontend **vanilla HTML/JS** qui se connecte à Synapse via `matrix-js-sdk` (lectures), et **envoie** via le BFF (écritures).

- Configurez `index.html` → `window.OWAPP_CONFIG` (HOMESERVER_URL, BFF_URL, APP_HEADERS).
- Ouvrez le fichier dans un serveur statique (ex: `npx serve .`), ou servez-le via votre app.

Routes utilisées :
- `POST /auth/matrix/token`
- `POST /chat/open` (+ header `x-matrix-access-token`)
- `POST /chat/send` (+ header `x-matrix-access-token`)
- `POST /chat/image/upload` (+ header `x-matrix-access-token`)
