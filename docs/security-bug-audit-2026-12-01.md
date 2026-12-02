# Security and bug audit — 2026-12-01

> **Status, 2026-12-01:** every finding below has been fixed or resolved on branch `docs/security-audit/2026-12-01`; see [Fix status](#fix-status). The findings are kept as written at audit time, and file locations refer to the audited commit `90d125e`, not to the fixed code.

## Scope and method

- Reviewed commit `90d125e` (branch `master`, clean worktree). Every served source file was read in full: `app.js`, `headscale-api.js`, `prefs-store.js`, `hash-password.js`, `middleware/`, `routes/`, `client/src/` (except CSS rules), `Dockerfile`, `docker-compose.yml`, `Caddyfile.example`, `.env.example`, `README.md`.
- Out of scope: the legacy `views/` and `public/` trees (nothing serves them and the Docker image does not copy them) and any real `.env` file (not read).
- Static review only. The application was not started and nothing was sent to a live Headscale. Headscale behaviour was checked against the upstream proto and router files at tag `v0.28.0`; dependency advisories come from `npm audit` on `package-lock.json`.
- Each candidate was re-checked by an independent second pass against the source before being listed (20 of 22 confirmed, 1 corrected, 1 dropped; that pass also added the `__proto__` variant of S1 and the truncated-response path of B3). Severity is given only to confirmed findings; items that depend on facts outside this repository are listed under "Needs validation" with no severity.
- Trust model: unauthenticated network clients and cross-origin web pages are untrusted; the signed-in admin is fully trusted; Headscale is a trusted upstream, but names inside its data (node hostnames, user names) are chosen by tailnet devices.

## Summary

No critical or high severity vulnerability was found. The authentication gate, CSRF defence and output encoding hold. The most important results are one medium security finding that depends on how port 3000 is exposed, one broken feature (expiring a pre-auth key does nothing and probably reports success), and two deployment items to check on the server.

| Class | Critical | High | Medium | Low | Info |
|---|---|---|---|---|---|
| Security | 0 | 0 | 1 | 4 | 2 |
| Bugs | 0 | 1 | 2 | 10 | 1 |
| Needs validation | 2 items, no severity | | | | |

```mermaid
graph LR
    A[Internet client] -->|HTTPS 443| C[Caddy]
    C -->|HTTP 3000, sets X-Forwarded-For| U[headscale-ui]
    A -.->|S1: direct HTTP 3000 if published, forged X-Forwarded-For| U
    U -->|Bearer API key, HTTP 8080| H[headscale]
    A -.->|V1: 8080 and 9090 published on 0.0.0.0| H
```

## Fix status

One commit per finding, in the order they were fixed. "Notes" says where the fix differs from the one proposed in the finding, or what was left out on purpose.

| ID | Status | Commit | Notes |
|---|---|---|---|
| S1 | Fixed | `7c684a3`, `f9388a5` | Buckets live in a `Map`, keyed by IPv4 address or IPv6 /64, with one shared bucket for anything that is not an address. An overall limit of 100 attempts per 15 minutes does not depend on client data. The README no longer publishes port 3000 on all interfaces. Accepted trade-off: attempts from about ten networks pause sign-in for everyone until the window ends; open sessions keep working. |
| S2 | Fixed | `c2f8981` | A successful sign-in clears that client's bucket; buckets are bounded and swept. Attempts are still counted before the password check, on purpose, so parallel requests cannot slip past. The overall limit is a pause, not the progressive delay first proposed: a delay does not bound parallel guessing. |
| S3 | Fixed | `0d44539` | Breaking change: in production the server exits when the secret is unset or a placeholder. A custom secret shorter than 32 characters only warns, so a working deployment is not stopped. |
| S4 | Fixed | `47276cf` | |
| S5 | Fixed | `0c6c6cb` | Hidden prompt, asked twice, or standard input. The argument form still works, with a warning. |
| S6 | Fixed | `2f69bdb` | `express` 4.22.3 and `qs` 6.16.2; `npm audit` reports 0 vulnerabilities. |
| S7 | Fixed, one item left | `ce0aad1`, `b108c09`, `ad9ed09`, `73a5e60` | Headers; internal address kept out of browser errors; container hardening and health check; Inter bundled through `@fontsource/inter`, Google removed from the page and the CSP. Not done: pinning `caddy:latest`, a service outside this project. |
| V1 | Checked: not exposed | none | The operator tested from outside the server: ports 3000 and 9090 do not accept connections. Port 8080 was not tested. |
| V2 | Confirmed and fixed | `4455f5a` | Reproduced with Docker Compose 5.8.1: an unquoted hash reached the container as `$2b$12`. The hash is now single-quoted in the examples, and a damaged hash is reported at start-up and at sign-in. |
| B1 | Fixed | `c208b5e` | |
| B2 | Fixed | `f9388a5` | Sign-in over plain HTTP answers 400 with an explanation; README corrected. |
| B3 | Fixed | `42683fc` | |
| B4 | Fixed | `538a380` | User names are checked for presence only; Headscale applies its own naming rules. |
| B5 | Fixed | `4d91af0` | |
| B6 | Fixed | `be54bc7` | |
| B7 | Fixed | `2074f10` | |
| B8 | Fixed | `9d7a81f` | Adds a "Try again" card and an error-boundary card: the only status shown outside the notification stack, and only when the app cannot render. |
| B9 | Fixed in the key form | `d389a6c` | The register dialog still sends a user name, because Headscale's register call takes one; labels show the ID when names clash. |
| B10 | Fixed | `9e70975` | Signal handlers in `app.js`. |
| B11 | Fixed | `7eb33b9` | The device list reloads every 30 s while the tab is visible. |
| B12 | Fixed | `8b7110a` | |
| B13 | Done, three items left on purpose | `5694267` | Left: the unused `headscaleFqdn` preference (a product decision), the legacy `views/` and `public/` trees, and `headscale-ui.md`. |
| B14 | Warning fixed | `c7a2724` | The key deletion is an upstream defect: it goes away with a Headscale release that contains the fix. |

Other changes on the branch:

- `341155b`: `.` and `..` are refused as device and user names, in the rename routes and in the Headscale client. After `5694267` switched to the WHATWG `URL` class, renaming to `..` sent the request one path level up. It needed a signed-in admin and reached no Headscale endpoint.
- `63bedd6`: a workflow that builds the image and publishes it to ghcr.io. Not an audit finding.

Verification after the fixes:

- Every server-side change was exercised through its route handler against a fake Headscale on loopback, before and after where that was meaningful.
- The Docker image was built from the branch: Vite compiled all 54 client modules without warnings, and the built page has no inline code and no third-party host.
- The built image passed a smoke test with the compose hardening flags, the real libraries and a fake Headscale on a private Docker network: start-up guards, sign-in and cookie attributes, the limiter, key expiry by `id`, request validation, preferences on the read-only file system, the health check, behaviour with Headscale down, restart, and shutdown.
- Not done: the UI was not viewed in a browser, and nothing was run against a real Headscale.

## Security findings

| ID | Severity | Finding | Location |
|---|---|---|---|
| S1 | Medium | Login rate limit is bypassed with a forged `X-Forwarded-For` when port 3000 is reachable directly | `routes/auth.js:16-30`, `app.js:41-43`, `README.md:67-90` |
| S2 | Low | Login limiter never prunes, counts successful logins, and has no global throttle | `routes/auth.js:8-30` |
| S3 | Low | Session secret silently falls back to `change-me` | `app.js:54`, `.env.example:10` |
| S4 | Low | Response time reveals whether the username is correct | `routes/auth.js:51-55` |
| S5 | Low | `hash-password.js` takes the plaintext password as a command-line argument | `hash-password.js:4`, `README.md:60` |
| S6 | Info | `qs` 6.15.4 has two moderate advisories; neither is reachable in this app | `package-lock.json` |
| S7 | Info | Header and container hardening gaps | `app.js:26-39`, `docker-compose.yml` |

### S1 — Rate limit bypass through a forged `X-Forwarded-For` (Medium)

`loginLimiter` buckets attempts by `req.ip`. With `TRUST_PROXY=true`, `app.set('trust proxy', 1)` makes `req.ip` the right-most `X-Forwarded-For` value, which is only trustworthy when every request arrives through the proxy. README step 5 tells users to publish `ports: "3000:3000"` while keeping `TRUST_PROXY=true`, so a client that connects straight to `http://host:3000` chooses its own `X-Forwarded-For` and gets a fresh bucket on every request. The 10-per-15-minutes limit never triggers and password guessing is bounded only by bcrypt speed. Impact is conditional: it needs port 3000 reachable (Docker-published ports bypass `ufw`) and a guessable password, after which the attacker controls the tailnet through the UI. The checked-in `docker-compose.yml` uses `expose` and is not affected.

Two variants share the same precondition. The header value is used unvalidated as a key on a plain object, so the constant header `X-Forwarded-For: __proto__` resolves to `Object.prototype`, skips the reset branch, turns the counter into `NaN`, and passes the `> MAX_ATTEMPTS` check forever (it also leaves a stray `count` property on `Object.prototype`). In the other direction, sending the admin's real address as the header 11 times fills the admin's bucket and locks them out of sign-in for 15 minutes.

Fix: do not publish the port (keep `expose`, or bind `127.0.0.1:3000:3000` for a Cloudflare Tunnel) and correct README step 5. In code, store buckets in a `Map`, and add a global failed-login throttle that does not depend on a client-supplied value (see S2).

### S2 — Limiter weaknesses (Low)

- `loginAttempts` gains one entry per distinct address and is never pruned, so memory grows without bound (fast with S1, slower with rotating IPv6 addresses).
- The counter increments before the password check and is not reset on success, so an admin who signs in and out more than 10 times in 15 minutes locks themself out.
- Limiting is per address only. There is a single account, so distributed or IPv6-rotating guessing is not slowed at all.
- When every client appears under one address (`TRUST_PROXY` unset behind a proxy, or two proxy hops such as a tunnel in front of Caddy while `trust proxy` is 1), any visitor who posts 11 logins per 15 minutes blocks the admin from signing in.

Fix: count failures only and delete the entry on success; sweep expired entries on a timer; add a global progressive delay on failed logins (delay rather than lockout, so an attacker cannot lock the admin out).

### S3 — Default session secret (Low)

`secret: process.env.SESSION_SECRET || 'change-me'` starts the server with a public signing key when the variable is missing, and `.env.example` ships a placeholder that works unchanged. Impact is limited because a forged cookie must still name a live random session ID in the in-memory store, so this weakens a defence layer and is not an authentication bypass by itself.

Fix: at startup in production, exit with an error when `SESSION_SECRET` is unset, shorter than 32 characters, or equal to either placeholder.

### S4 — Username timing oracle (Low)

A wrong username returns before `bcrypt.compare` (about 1 ms) while a correct one costs a full bcrypt comparison (hundreds of ms), so the admin username can be confirmed remotely. Low because there is one account and the default name is `admin`.

Fix: always run `bcrypt.compare(password, adminHash)` and combine its result with the username check.

### S5 — Password on the command line (Low)

`node hash-password.js 'password'` leaves the plaintext in shell history and makes it visible in the process list while it runs.

Fix: read the password from a hidden TTY prompt or stdin when no argument is given, and document that form in the README.

### S6 — `qs` advisories (Info)

`npm audit` reports GHSA-4mjr-xmp4-gh2g and GHSA-6pq8-jhm2-2vcw against `qs` 6.15.4 (pulled in by Express 4.22.2). Both need attacker data to reach `qs.stringify`, which this code never calls, so they are not exploitable here. No other advisory applies to the locked versions.

Fix: `npm audit fix` moves `qs` to 6.16.0 or later without a breaking change.

### S7 — Hardening gaps (Info)

No reachable weakness was found for these; they are defence in depth.

- CSP lacks `base-uri 'self'`, `form-action 'self'` and `frame-ancestors 'none'`. `X-Powered-By` is not disabled. No `Strict-Transport-Security` is sent (Caddy does not add it by default).
- The sign-in page loads Inter from Google Fonts, so every visit discloses the admin's IP address and the UI origin to a third party. Self-hosting the font also lets the CSP drop both Google hosts.
- `caddy:latest` is unpinned. The `headscale-ui` service sets no `read_only`, `cap_drop: [ALL]` or `security_opt: [no-new-privileges:true]`, and the image has no `HEALTHCHECK`.
- `routes/respond.js` returns raw upstream error text, including the internal `HEADSCALE_URL`, to the browser. Only the signed-in admin sees it.

## Needs validation

These depend on facts that are not in the repository. They have no severity until checked.

| ID | Question to answer on the server | Location |
|---|---|---|
| V1 | Are Headscale's 8080 and 9090 reachable from the internet? | `docker-compose.yml:5-7` |
| V2 | Does the bcrypt hash survive Compose `env_file` interpolation? | `.env.example:7`, `README.md:36-63` |

### V1 — Headscale ports published on all interfaces

The `headscale` service publishes `0.0.0.0:8080` (control plane and REST API over plain HTTP, bypassing Caddy's TLS) and `0.0.0.0:9090`. In Headscale v0.28.0 the metrics listener serves `/metrics` and debug handlers (config, policy, node store, registration cache, map responses) with no authentication. Whether they are exposed depends on `metrics_listen_addr` in `/root/headscale/config/config.yaml` (the sample default is loopback, which makes the published port inert) and on the host firewall, remembering that Docker-published ports bypass `ufw`.

Check: from an outside host, request `http://<server>:9090/metrics` and `http://<server>:8080/health`. If either answers, bind the ports to `127.0.0.1` or remove the mappings and let Caddy be the only entry point. This service is outside the part of the compose file this project owns, so it is flagged for the operator.

Result, 2026-12-01: the operator ran the check from outside the server. Port 9090 refused the connection and port 3000 timed out, so neither is exposed. Port 8080 was not tested.

### V2 — bcrypt hash and `$` interpolation in `env_file`

Docker Compose applies `$VAR` interpolation to unquoted and double-quoted values in files loaded through `env_file`. In `ADMIN_PASSWORD_HASH=$2b$12$<salt+hash>`, `$2b` and `$12` are not valid variable names and are kept, but the third segment usually starts with a letter and is then replaced by an empty string up to the first `.` or `/`. The mangled hash makes every login fail with "Invalid credentials" (it fails closed; bcryptjs rejects a hash that is not 60 characters). The npm `dotenv` loader used by `npm start` does not interpolate, so local runs are unaffected.

Check: inside the running container, confirm the variable is 60 characters long. Fix: single-quote the value in `.env.example` and say so in README step 4; single quotes are literal for both Compose and `dotenv`.

Result, 2026-12-01: confirmed with Docker Compose 5.8.1 and a made-up hash. Unquoted or double-quoted, the container received `$2b$12`; single-quoted, it received the full value. Fixed in `4455f5a`.

## Bugs

| ID | Severity | Finding | Location |
|---|---|---|---|
| B1 | High | Expiring a pre-auth key sends `key` but Headscale v0.28.0 expects `id` | `headscale-api.js:157-159` |
| B2 | Medium | README settings plus plain `http://host:3000` give a silent sign-in loop | `app.js:57-62`, `README.md:67-108` |
| B3 | Low | A mapper exception or a truncated upstream response leaves the request hanging | `headscale-api.js:37-62`, `client/src/api.js:21-25` |
| B4 | Low | No server-side validation of request bodies; a missing name renames to `undefined` | `routes/devices.js:19-25`, `routes/users.js:11-17`, `routes/preauth.js:23` |
| B5 | Low | A failed preferences write is reported as saved | `prefs-store.js:35-44`, `routes/prefs.js:43-44` |
| B6 | Low | UTC cannot be selected as the time zone | `routes/prefs.js:7`, `routes/prefs.js:38` |
| B7 | Low | The saved theme never applies on the sign-in screen of a new browser | `client/src/App.jsx:53`, `client/src/App.jsx:71-78` |
| B8 | Low | No recovery when the first `/session` or `/prefs` request fails; no error boundary | `client/src/App.jsx:50-59`, `client/src/App.jsx:82-98` |
| B9 | Low | User pickers match on name instead of ID | `client/src/pages/Devices.jsx:168`, `client/src/pages/Keys.jsx:62` |
| B10 | Low | Node runs as PID 1 with no signal handler, so `docker stop` waits for the kill timeout | `Dockerfile:31`, `app.js:121` |
| B11 | Low | "Live node status" is fetched once and never refreshed | `client/src/pages/Devices.jsx:202`, `client/src/hooks.js:26-28` |
| B12 | Low | If key creation returns no key, the UI reports success and shows nothing | `routes/preauth.js:36-45`, `client/src/pages/Keys.jsx:80` |
| B13 | Info | Dead code, deprecated APIs and stale documentation | several |
| B14 | Medium | Delete-user warning is wrong; Headscale v0.28.0 deletes every pre-auth key with a user | `client/src/pages/Users.jsx:126` |

### B1 — Expire sends the wrong field (High)

`expirePreAuthKey` posts `{ key: "<id>" }` to `/api/v1/preauthkey/expire`. At tag `v0.28.0` the request message is `ExpirePreAuthKeyRequest { uint64 id = 1; }` with no `key` field. The gateway is created with default options, which ignore unknown JSON fields, so Headscale receives `id = 0`. The upstream database function is a plain `UPDATE … WHERE id = ?` with no rows-affected check and returns no error when nothing matches, so the likely result is a 200: the UI says "Key expired … can no longer be used" while the key stays valid. If a layer in between rejects the request the symptom is an error toast instead; either way the key is not expired. This is rated high because revoking a leaked key is a security operation and the failure is probably silent. Confirmed against the upstream proto, handler and database code; not exercised against a live server.

Fix: send `{ id: String(keyId) }`. Reject a non-numeric `:id` in `routes/preauth.js` with 400.

### B2 — Sign-in loop over plain HTTP (Medium)

With `NODE_ENV=production` and `TRUST_PROXY=true` the session cookie is `Secure`, and express-session does not emit `Set-Cookie` on a request it considers non-HTTPS. README step 7 says the UI "will be available on port 3000", but over `http://host:3000` the login answers 200, no cookie is set, the next request is 401, and the user is returned to the sign-in screen with "Session ended". Based on express-session's documented behaviour; not executed.

Fix: same README correction as S1 (reach the UI only through the TLS proxy or tunnel). Optionally log a warning when a login succeeds on a request where `req.secure` is false and the cookie is `Secure`.

### B3 — Requests that never get an answer (Low)

Two paths in `httpRequest` end without calling the route's callback. First, `try { callback(null, JSON.parse(responseBody)); } catch (e) { callback(new Error('Invalid JSON…')); }` also catches anything thrown inside the caller's callback, for example a `shape` mapper hitting an unexpected payload (`maskKey` on a null entry, `.map` on a non-array); `settled` is already true, so the second callback does nothing and nothing is logged. This is latent: a healthy v0.28.0 does not send such data. Second, only `data` and `end` are handled on the response, so if Headscale drops the connection after the headers (for example a restart mid-response) neither `end` nor the request's `error` fires. In both cases no response is sent. The browser's `fetch` has no timeout and a busy `Modal` disables Cancel and Escape, so the dialog cannot be closed without reloading the page.

Fix: parse inside the `try` and call the callback outside it; handle `aborted`/`error`/premature `close` on the response. In `routes/respond.js`, wrap `shape(data)` in `try/catch`, log, and answer 502. Add an `AbortSignal.timeout` to the client's `fetch`.

### B4 — Missing request validation (Low)

Route handlers pass `req.body` fields straight to the API client. `POST /api/nodes/:id/rename` or `/api/users/:id/rename` with a body lacking `newName` calls `encodeURIComponent(undefined)` and asks Headscale to rename the object to the literal `undefined`; `POST /api/nodes/register` without fields sends `user=undefined&key=undefined`. The React client always sends these fields, so this needs a hand-made request from the signed-in admin. Two cases are reachable from the UI: a whitespace-only device name passes the browser's `required` check, is trimmed to empty, and produces a confusing upstream error; and an invalid key expiry is silently coerced to 1 hour instead of being rejected.

Fix: validate in each route (non-empty trimmed strings, numeric IDs, a positive integer expiry, the same name pattern the client uses for users) and answer 400.

### B5 — Preference write failures are hidden (Low)

`save()` logs and ignores a failed `writeFileSync`, so `PUT /api/prefs` answers 200 and the UI says "Preferences saved" while the change is lost on restart (for example when the data volume is not writable). The write is also not atomic, and a truncated file silently resets everything to defaults. Separately, `PUT /api/prefs` drops invalid fields without saying so and still answers 200, so a rejected value is also reported as saved.

Fix: return the error to the route and answer 500; write to a temporary file and `rename` it over the target; answer 400 when a supplied field is invalid.

### B6 — UTC is not selectable (Low)

`Intl.supportedValuesOf('timeZone')` returns 418 canonical zones and does not include `UTC`, `Etc/UTC` or `GMT` (checked on Node). The picker therefore cannot offer UTC and the server rejects it.

Fix: append `'UTC'` to `ALL_TZ`.

### B7 — Server theme never reaches the sign-in screen (Low)

On first mount the `[theme]` effect writes the default `light` to `localStorage` before the `/session` request resolves, so `if (!storedTheme())` in `checkSession` is always false. A browser with no stored theme always shows the light sign-in screen even when the saved preference is dark, contrary to the comment on that function.

Fix: only write `localStorage` when the user toggles the theme or after the server value has been applied.

### B8 — No recovery from a failed first load (Low)

If `GET /api/session` fails, `user` stays `undefined` and the app renders nothing but a toast. If the post-login `/prefs` request fails, `settings` stays `null` and the page body stays empty. Neither is retried. There is also no error boundary, so any render exception leaves a blank page; one realistic trigger is a saved time zone that the server's ICU knows and the browser does not, which makes every `toLocaleString` call in `format.js` throw.

Fix: show a retry screen for both states and add a top-level error boundary.

### B9 — Users selected by name (Low)

The register dialog and the create-key form use `u.name` as the option value and look the user up by name. Headscale allows users with the same or an empty name across identity providers (realistic only with OIDC users), in which case the first match is used and a key can be created for the wrong user.

Fix: use `u.id` as the option value in the create-key form. Headscale's register call itself takes a user name, so the same ambiguity in the register dialog is inherent upstream; show the ID next to the name there.

### B10 — Slow container stop (Low)

Node is PID 1 and installs no `SIGTERM` handler, so the signal is ignored and `docker stop` waits 10 seconds before killing the process on every restart or redeploy.

Fix: add `init: true` to the `headscale-ui` service, or handle `SIGTERM`/`SIGINT` by closing the server.

### B11 — Stale "live" status (Low)

The Tailnet card is labelled "Live node status", but devices, users and keys are loaded once per page visit. Online state and the gauge go stale until the user navigates away and back.

Fix: refresh on an interval and on window focus, or relabel the card.

### B12 — Created key can be lost silently (Low)

If Headscale's creation response has neither `preAuthKey.key` nor `key`, the server returns `{ newKey: '' }`, the UI shows "Pre-auth key created", and no dialog opens. The key exists but its only copy is gone.

Fix: answer 502 when no key is found in the response.

### B13 — Cleanup (Info)

- Unused: the `headscaleFqdn` preference ("Public URL") is stored and never read; `listPreAuthKeys(user)` in `headscale-api.js` has no caller; `.dockerignore` still lists `sessions.db`.
- Deprecated Node APIs: `url.parse` and `req.abort()` in `headscale-api.js` (use `new URL()` and `req.destroy()`).
- Stale documentation: `CLAUDE.md` says nodes carry `forcedTags` and `validTags`, but v0.28.0 has a single `tags` field (the code is correct); `headscale-ui.md` still describes the original EJS and Bootstrap design; the Preferences page calls `America/Toronto` the "Server default" although it is a hard-coded constant.
- Legacy `views/` and `public/` are unreachable and can be deleted.

### B14 — Delete-user warning is wrong, and v0.28.0 deletes every pre-auth key (Medium)

Added on 2026-12-01 after the first version of this report, while fixing B13. The delete-user dialog said the user's devices and keys are removed too. In Headscale v0.28.0, `DestroyUser` refuses a user that still has nodes ("user not empty: node(s) found") and then destroys the result of an unfiltered `ListPreAuthKeys`, which is every pre-auth key in the database, including other users' keys. Upstream `main` filters by user. Confirmed in the upstream source at tag `v0.28.0`; not exercised against a live server.

Fix: correct the dialog text so the admin knows both facts before confirming. The key loss itself is an upstream defect that goes away with a Headscale release containing the fix.

## Controls verified

- Every data and state-changing route is mounted after `middleware/auth.js`; only `/api/session`, `/api/login` and `/api/logout` are public, and `/api/session` exposes nothing but the theme.
- CSRF: non-GET requests require `Content-Type: application/json`, which a cross-origin page cannot send without a CORS preflight that is never granted, and the cookie is `SameSite=Lax` and `HttpOnly`. All GET routes are read-only.
- Session fixation: the session is regenerated on login. Sessions are created only after a successful login, so unauthenticated clients cannot fill the memory store.
- XSS: no `dangerouslySetInnerHTML`, `innerHTML`, `eval` or data-built external `href`; device-controlled names render as text. No inline styles or scripts, so the CSP holds without `unsafe-inline`.
- The Headscale API key stays server-side. Existing pre-auth keys are truncated in both the key list and the node list; a full key is sent only in the creation response.
- Path parameters and names are passed through `encodeURIComponent` before reaching Headscale. Preference updates are built from a fixed key list, so there is no prototype pollution or arbitrary write.
- The container runs as the unprivileged `node` user and `.env` is excluded from the image build context.
- Headscale v0.28.0 compatibility, checked against the upstream proto and handlers: every other call matches (paths, methods, `user` as a numeric ID for key creation and as a name for registration, node `tags`, key `aclTags`, and `GET /version` returning a `version` field with no authentication). The one mismatch is B1.

## Limits of this audit

- No dynamic testing during the audit itself, so findings that rest on library or upstream behaviour (B1, B2, V1, V2) say so. The fixes were tested afterwards; see [Fix status](#fix-status).
- The dev-only Vite toolchain was checked for advisories only.
- The audit skill's scripted multi-agent workflow and validators were not available in this environment; its evidence rules (a named boundary and result for every finding, severity only for confirmed items, independent re-verification) were applied by hand. This is a single pass and does not prove the absence of other defects.
