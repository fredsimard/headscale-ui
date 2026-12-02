# Headscale UI

A lightweight web interface for managing a [Headscale](https://github.com/juanfont/headscale) instance via its REST API. Runs as a separate Docker container alongside your existing Headscale setup.

## Features

- **Devices** — list, rename, delete nodes; register new devices by node key
- **Users** — list, create, rename, delete Headscale users
- **Pre-Auth Keys** — create (reusable, ephemeral, custom expiry), list, and expire keys per user
- React UI with a neumorphic design, light and dark themes, responsive down to phone width
- Session-based admin login with bcrypt and rate limiting
- All Headscale API calls are server-side — the API key never reaches the browser

## Setup

### 1. Generate a Headscale API key

On your Headscale server:

```bash
docker exec headscale headscale apikeys create --expiration 365d
```

Copy the returned key.

### 2. Clone the repository

Clone into a subdirectory alongside your existing Headscale compose setup:

```bash
git clone https://github.com/fredsimard/headscale-ui.git
```

### 3. Create the `.env` file

```bash
cp headscale-ui/.env.example .env
```

> **Note:** Place the `.env` file in the same directory as your main `docker-compose.yml`, not inside the `headscale-ui` subfolder.

Edit `.env` and fill in:

| Variable | Description |
|---|---|
| `HEADSCALE_URL` | Internal Docker URL of Headscale — check your `config.yaml` for `listen_addr` (e.g., `http://headscale:8443`) |
| `HEADSCALE_API_KEY` | The API key from step 1 |
| `ADMIN_USERNAME` | Login username (default: `admin`) |
| `ADMIN_PASSWORD_HASH` | bcrypt hash of your password, inside single quotes (see below) |
| `SESSION_SECRET` | A long random string for session signing, for example the output of `openssl rand -hex 32`. Required: in production the server exits at startup if it is unset or still the example value |

> **Important:** The default port is `8080` but your Headscale may be configured to listen on a different port (e.g., `8443`). Check the `listen_addr` value in your Headscale `config.yaml` to confirm.

### 4. Generate the password hash

Run this on any machine with Node.js installed:

```bash
npm install
node hash-password.js
```

Type the password when asked (it is not shown, and is asked twice), then paste the output into `ADMIN_PASSWORD_HASH` in your `.env` file, inside single quotes:

```
ADMIN_PASSWORD_HASH='$2b$12$...'
```

> **Important:** The single quotes are required. A bcrypt hash contains `$` signs, and without the quotes Docker Compose reads each `$...` as a variable and cuts the hash short. Sign-in then always fails with "Invalid credentials"; the UI's log says when the hash it received is not valid.

Passing the password as an argument still works, but it is then saved in your shell history.

### 5. Merge the docker-compose.yml

Add the `headscale-ui` service from `headscale-ui/docker-compose.yml` into your existing `docker-compose.yml`, and include the named volume so preferences persist across rebuilds. How the port is declared depends on what sits in front of the UI:

- **Caddy in the same compose project:** keep `expose: ["3000"]` as in `headscale-ui/docker-compose.yml`. Caddy reaches the UI over the Docker network and nothing is published on the host.
- **Cloudflare Tunnel or another proxy running on the host:** publish the port on loopback only, as below.

Do not publish the port on all interfaces (`"3000:3000"`). With `TRUST_PROXY=true` the UI trusts the `X-Forwarded-For` header, so a client that reaches port 3000 directly can forge its address and evade the login rate limit. Docker-published ports also bypass `ufw`.

```yaml
services:
  headscale-ui:
    build:
      context: ./headscale-ui
      dockerfile: Dockerfile
    container_name: headscale-ui
    restart: unless-stopped
    env_file: .env
    environment:
      - NODE_ENV=production
      - TRUST_PROXY=true
    volumes:
      - headscale_ui_data:/app/data
    read_only: true
    tmpfs:
      - /tmp
    cap_drop:
      - ALL
    security_opt:
      - no-new-privileges:true
    depends_on:
      - headscale
    ports:
      - "127.0.0.1:3000:3000"

volumes:
  headscale_ui_data:
```

> **Note:** The `headscale_ui_data` volume stores user preferences (timezone, date format, theme, etc.) on disk. Without it, preferences reset every time the container is rebuilt.

### 6. Configure reverse proxy (optional)

**Caddy:** Add the snippet from `Caddyfile.example` to your Caddyfile, replacing the domain with yours.

**Cloudflare Tunnel:** Point a public hostname to `http://localhost:3000`. No Caddy configuration needed for the UI in this case.

### 7. Deploy

From the directory containing your main `docker-compose.yml`:

```bash
docker compose up -d --build
```

The UI is available through your reverse proxy or tunnel on your configured domain.

> **Note:** With `NODE_ENV=production` and `TRUST_PROXY=true` the session cookie is HTTPS-only, so signing in over plain `http://<host>:3000` is refused with a message. Use the HTTPS address. For a deployment without TLS on a trusted network, remove `TRUST_PROXY=true`.

## Development

```bash
npm install
cp .env.example .env
# Edit .env with your local Headscale details and a password hash
npm run dev          # API server on :3000, auto-reloads
npm run dev:client   # in a second terminal: UI on http://localhost:5173
```

To run without the Vite dev server, use `npm run build && npm start` and open port 3000. The Docker image builds the client itself.

## Architecture

```mermaid
graph LR
    Browser -->|HTTPS| CF[Cloudflare Tunnel / Caddy]
    CF -->|HTTP :3000| UI[headscale-ui\nReact + Express API]
    UI -->|HTTP :8443| HS[headscale\nREST API]
```

- The UI runs as a separate Docker container — Headscale is unaware of its existence
- All Headscale API calls are made server-side using the API key
- Authentication is handled entirely by the UI app, independent of Headscale
- Session data (login) is in-memory — restarts require re-login, but preferences persist on disk via the `headscale_ui_data` volume
- Both containers must be on the same Docker network for internal communication