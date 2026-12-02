# Headscale UI

Web UI for managing a Headscale v0.28.0 instance via its REST API. Runs as a Docker container alongside Headscale.

## Tech Stack

- Node.js with Express 4 serving a JSON API under `/api`
- React 19 single-page client built with Vite (plain JavaScript, no router or UI library)
- Neumorphic design in `client/src/styles.css`, light and dark, Inter bundled with the client through `@fontsource/inter` (no third-party request; the CSP allows fonts and styles from `'self'` only). Highlight colour is neon orange `#FF6115` (`--accent`; use `--accent-text` for small orange text). Focused fields get an orange glow (`--glow`), not a dark stroke
- bcryptjs for password hashing (pure JS, no native deps)
- In-memory sessions via express-session
- All Headscale API calls are server-side (API key never reaches the browser)

## Project Layout

```
app.js                 # Express entry point: security headers, session, /api, static client
headscale-api.js       # Headscale REST API client (callback-style, uses http module)
hash-password.js       # CLI: node hash-password.js → asks for a password (or reads stdin), prints its bcrypt hash
prefs-store.js         # Preferences persisted to data/prefs.json
middleware/auth.js     # Session guard (401 JSON)
middleware/login-limiter.js # In-memory sign-in limiter: per client network and overall
routes/auth.js         # Session, login/logout
routes/devices.js      # Nodes: list, rename, delete, register by node key
routes/users.js        # Users: list, create, rename, delete
routes/preauth.js      # Pre-auth keys: list, create, expire
routes/prefs.js        # Preferences: timezone, date/time format, theme, Headscale FQDN
routes/status.js       # ACL policy flag and Headscale version for the footer
routes/respond.js      # Shared JSON responder for Headscale callbacks
routes/mask-key.js     # Truncates pre-auth keys before they reach the browser
client/src/App.jsx     # Session, theme, preferences, routing
client/src/pages/      # Login, Devices, Users, Keys, Preferences
client/src/components/ # Layout, Modal, ThemeSwitch, Gauge, Controls, etc.
```

> **Legacy files:** `views/` (EJS templates) and `public/` (old CSS and JS) are from the pre-React UI and are kept for now. Nothing serves them, `ejs` is no longer a dependency, and the Dockerfile does not copy them. Don't edit them; they can be deleted once the React UI is confirmed against the real Headscale.

## Running Locally

```bash
npm install
cp .env.example .env   # then edit with your Headscale URL, API key, and a password hash
npm run build          # builds client/dist, served by Express
npm start              # or: npm run dev (server uses --watch, requires Node 18+)
```

For client work, run `npm run dev` and `npm run dev:client` side by side, then open http://localhost:5173 (it proxies `/api` to port 3000).

Login with the `ADMIN_USERNAME` / password matching `ADMIN_PASSWORD_HASH` from `.env`.

## Docker

```bash
docker compose up -d --build
```

The `docker-compose.yml` includes three services: `headscale`, `caddy`, and `headscale-ui`. Only modify the `headscale-ui` service. Caddy reverse-proxies the UI — see `Caddyfile.example`.

## Key Design Decisions

- Server code stays callback-style (no async/await); the client uses async/await. Docker uses Node 22
- Security headers set inline in app.js instead of helmet (avoids native dep issues)
- CSRF: sameSite=lax cookie, and every non-GET API request must be `Content-Type: application/json`
- Headscale failures are returned as 502 so they never look like an expired UI session (401)
- Existing pre-auth keys are truncated server-side; a full key is sent only once, on creation
- Rate limiter for login is a simple in-memory counter instead of express-rate-limit
- No database — session state is in-memory (restart clears sessions, fine for single admin)
- Environment config via dotenv: `HEADSCALE_URL`, `HEADSCALE_API_KEY`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`
- Preferences are persisted to disk; the browser also remembers the theme for the sign-in screen
- All events and errors go through `client/src/notifications.js` (`notify.success/info/error`), shown as macOS-style notifications at the top right. Don't add inline status text. Errors stay until dismissed; others close after 5 s
- Footer shows the policy flag (`GET /api/v1/policy`) and the server version (`GET /version`), fetched after sign-in
- Shadows are kept tight to elements: `--depth: 3px`, `--blur: 7px`

## Headscale API

All calls go through `headscale-api.js`. The API client uses Node's built-in `http`/`https` modules with callbacks. Errors from unreachable Headscale are caught and shown as alerts in the UI rather than crashing the app.

API base path: `/api/v1` (Headscale v0.28.0).

Endpoints used:
- `GET /node` — list all nodes (includes `tags`, and `aclTags` on the node's pre-auth key, for tag display)
- `POST /node/:id/rename/:name` — rename a node
- `DELETE /node/:id` — delete a node
- `POST /node/register` — register by node key
- `GET /user` — list users
- `POST /user` — create user
- `POST /user/:id/rename/:name` — rename user
- `DELETE /user/:id` — delete user
- `GET /preauthkey` — list pre-auth keys per user
- `POST /preauthkey` — create pre-auth key
- `POST /preauthkey/expire` — expire a key
- `GET /policy` — fetch ACL policy (for footer flag)
- `GET /version` — server version for the footer (at the root, not under `/api/v1`, no auth required)

## Testing

No test suite. Verify manually:
1. `npm run build` succeeds and the login page renders at `/login`
2. Bad credentials show "Invalid credentials"
3. Authenticated pages show Headscale data or a clear connection error
4. Unauthenticated requests redirect to `/login`
5. Search boxes on Devices and Users filter in real time across all fields
6. Device tags display and are searchable
7. Footer shows a flag when an ACL policy is active
8. Preferences page lets you set timezone, date format, and Headscale public FQDN
