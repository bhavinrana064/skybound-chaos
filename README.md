# Skybound Chaos

An original, cooperative **3D physics-puzzle platformer** for solo play or up to **4 players online**, built with a **Three.js + React** browser client and a **separate dedicated, server-authoritative Express + WebSocket + SQLite server** (no PeerJS).

---

## Honest Delivery Status (Implemented vs. Remaining)

This project is built in transparent milestones. Only validated, start-to-finish playable levels are marked playable; all unbuilt levels are locked and clearly labeled **Coming Soon** in the catalog.

| Milestone | Status | What Is Included Today |
| :--- | :--- | :--- |
| **1. Foundation** | **Complete** | Separated `client/`, `server/`, `shared/`, `assets/`, `tests/` structure, `/api/health`, live-3D title screen, lobby, solo mode, responsive movement with coyote time & jump buffer, keyboard + gamepad + drag/pointer-lock camera. |
| **2. Playable Multiplayer Slice** | **Complete** | Dedicated authoritative Node/Express + `ws` server (60 Hz fixed simulation, 20 Hz snapshots), private 6-character invite-code rooms (1–4 players, 5th rejected), client prediction & reconciliation, remote interpolation, automatic host migration on disconnect, crate drop on disconnect, reconnect & 8-character campaign resume, quick chat (`1–5`), 3D pings (`Q`), 4 emotes, RTT indicator, schema/size/rate-limit validation. |
| **3. Persistence & Rewards** | **Complete** | Server-side SQLite database (`node:sqlite`, WAL mode, `schema_migrations`), `SAVE_SCHEMA_VERSION = 1` with `v0 → v1` migration & corrupt/future-save rejection, `scrypt` + `timingSafeEqual` password hashing, `SHA-256`-hashed opaque Bearer tokens kept strictly in browser memory (never `localStorage`/`sessionStorage`), guest profiles with explicit notice & upgrade-to-account flow, atomic idempotent coin rewards, anti-AFK completion check, best-time records, medals, settings persistence, and checkpoint campaign saves. |
| **4. Progression & World 1** | **Partial (4 of 10 levels)** | 10 equal-physics character types (6 free starters + 4 unlockable from 2,500–8,000 coins), 8 body colors, 10 hair colors, 8 clothing dye colors, 59 3D cosmetic items across 7 mix-and-match slots (6 free starters, 7 hairstyles, headwear, tops, bottoms, footwear, accessories, and full themed outfits/bundles — zero loot boxes), coin transaction ledger, 10 medals, and **4 hand-authored, validated playable levels** in **World 1: Sky Foundry** (`1-1` Brasswind Dock, `1-2` Conveyor Crossing, `1-3` Counterweight Court, `1-4` Updraft Spires — 10 checkpoints each). |
| **5. World Expansion** | **Remaining** | Sky Foundry levels `1-5` through `1-10` plus Worlds 2–5 (`Clockwork Ruins`, `Neon Factory`, `Glacier Peak`, `Zero-G Lab` — **46 of 50 levels** total), full ~15-minute pacing expansions, and world-specific mechanics (rotating interlocking gears, laser routing, magnets, slippery ice/avalanches, zero-G gravity flips). |
| **6. Release Readiness** | **Partial** | Automated unit/integration/multiplayer/restart tests, security checks, and deployment/backup docs are included. Load/soak testing, automated CDN/managed-DB migration, and production observability remain for full release. |

### Playable Levels vs. Catalog

| World | Playable Now | Coming Soon |
| :--- | :--- | :--- |
| 1. Sky Foundry | `1-1` Brasswind Dock, `1-2` Conveyor Crossing, `1-3` Counterweight Court, `1-4` Updraft Spires | `1-5` to `1-10` (6 levels) |
| 2. Clockwork Ruins | — | `2-1` to `2-10` (10 levels) |
| 3. Neon Factory | — | `3-1` to `3-10` (10 levels) |
| 4. Glacier Peak | — | `4-1` to `4-10` (10 levels) |
| 5. Zero-G Lab | — | `5-1` to `5-10` (10 levels) |

---

## Project Structure

- `server.ts` — root entry point booting Express + WebSocket server on `PORT` (default `3000`, `0.0.0.0`).
- `client/` — React + TypeScript menus, HUD, modals, network clients (`net/api.ts`, `net/socket.ts`), and isolated Three.js engine (`game/Engine.ts`).
- `server/` — authoritative server (`app.ts`), room & 60 Hz simulation loop (`rooms.ts`), SQLite persistence & migrations (`db.ts`), crypto & rate limiters (`security.ts`).
- `shared/` — shared types/protocol (`types.ts`), catalog/economy (`catalog.ts`), deterministic 3D physics (`physics.ts`), validation & save migrations (`validation.ts`), and playable Sky Foundry levels (`levels/skyFoundry.ts`).
- `assets/` — 100% procedural canvas textures (`textures.ts`), composite 3D character rigs & outfits (`characters.ts`, `cosmetics3d.ts`), puzzle rigs & floating workshop props (`puzzleProps.ts`, `props.ts`), Web Audio synthesizer (`audio.ts`), and `ASSETS_LICENSE.md`.
- `tests/` — `node:test` suites covering physics/levels, persistence/economy/auth, and live multi-client WebSocket multiplayer & server restart.
- `src/` — thin Vite entry shims (`main.tsx`, `index.css`).
- `.env.example` — example server configuration with no real credentials.

---

## Prerequisites & Local Setup

- **Node.js 22.13+** (uses built-in `node:sqlite` and native TypeScript type-stripping; tested on Node `v22.24.0`).

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment (optional for local dev)**
   ```bash
   cp .env.example .env
   ```
   Variables:
   - `PORT` — HTTP/WebSocket port (default `3000`).
   - `NODE_ENV` — `development` (mounts Vite middleware) or `production` (serves built `dist/`).
   - `DATABASE_PATH` — path to the SQLite file (default `./data/wobble-squad.db`; parent directory is created automatically and ignored by git).
   - `ALLOWED_ORIGINS` — comma-separated list of permitted browser origins for CORS and WebSocket `Origin` verification in production (leave empty for same-origin local development).
   - `APP_URL` — public origin where the app is served.
   - `TRUST_PROXY` — set to `true` when deployed behind a single reverse proxy (Caddy/Nginx/Cloud Run) so rate limiting uses the real client IP.
3. **Run in development**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`. Health check is available at `http://localhost:3000/api/health`.
4. **Build and run in production**
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

---

## Automated Testing & Verification

```bash
# Run all unit, persistence, economy, and live multiplayer tests
npx --yes tsx --test tests/*.test.ts

# Type-check with TypeScript
npm run lint

# Build production client bundle
npm run build
```

> Note: Node 22 prints a harmless `ExperimentalWarning: SQLite is an experimental feature` when using `node:sqlite`.

---

## Manual 2–4 Player Multi-Device Test Guide

1. Start the server (`npm run dev` or `NODE_ENV=production npm start`) on a machine reachable by your test devices (same LAN IP or a deployed HTTPS domain).
2. Open the app in **2 to 4 separate browser windows or devices** (each tab receives its own in-memory guest session, or sign in with distinct accounts).
3. On Device 1, open **Online Co-op → Create Room** and share the **6-character Room Invite Code** (also save the **8-character Campaign Save Code**).
4. On Devices 2–4, open **Online Co-op → Join by Invite Code** and enter the 6-character code. Confirm all players appear in the 4-slot lobby with their chosen character shape/color.
5. Try joining with a **5th** browser tab to verify the server rejects it with `This room is already full (4/4 players).`
6. Click **Start Game** on Device 1 and test:
   - Moving, jumping, grabbing crates (`E`), quick chat (`1–5`), 3D pings (`Q`), and emotes.
   - Reaching **Checkpoint 1** (note the `+10 coins` server reward toast and lit emerald lantern).
   - Closing Device 2's tab while carrying a crate (confirm the crate immediately drops on Device 1).
   - Closing Device 1's tab while Device 2 stays connected (confirm party leadership automatically migrates without ending the session).
   - Stopping and restarting the server, then entering the **8-character Campaign Save Code** under **Continue** to verify the squad resumes at Checkpoint 1 with coins and purchased outfits intact.

---

## Database Storage, Backup & Restore

- Persistence uses a **local SQLite database file** (`DATABASE_PATH`, WAL mode). It is **not** an external managed cloud database out of the box.
- Schema upgrades run automatically at startup via the `schema_migrations` table; campaign save payloads carry `schemaVersion` (`1`) and migrate `v0` saves forward while cleanly rejecting malformed or newer-version payloads.
- **Online-safe backup (SQLite CLI):**
  ```bash
  sqlite3 ./data/wobble-squad.db ".backup './backups/wobble-squad-$(date +%F-%H%M).db'"
  ```
- **Restore:** stop the server, replace the DB file (and remove any stale `-wal` / `-shm` sidecar files), then start the server again:
  ```bash
  rm -f ./data/wobble-squad.db-wal ./data/wobble-squad.db-shm
  cp ./backups/wobble-squad-YYYY-MM-DD-HHMM.db ./data/wobble-squad.db
  NODE_ENV=production npm start
  ```

---

## Deployment & Hosting Expectations

Running online multiplayer persistently requires a **long-lived Node.js host with WebSocket support and persistent disk storage** (for example: a VPS with Docker/systemd, Fly.io with a volume, Railway with a volume, or Render with a persistent disk).

- **TLS (`HTTPS` / `WSS`):** The browser client automatically switches from `ws://` to `wss://` when loaded over `https://`. Terminate TLS in front of Node using a reverse proxy such as **Caddy** or **Nginx** and set `TRUST_PROXY=true` and `ALLOWED_ORIGINS=https://your-domain.example`.
- **Example Caddyfile:**
  ```caddy
  your-domain.example {
    reverse_proxy 127.0.0.1:3000
  }
  ```
- **Example Nginx WebSocket proxy snippet:**
  ```nginx
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 3600s;
  }
  ```
- **Important note on serverless hosts (e.g., stateless Cloud Run):** Serverless containers without sticky sessions and persistent volumes will reset local SQLite files on cold restart and drop WebSockets during idle scale-down. For multi-instance horizontal scaling, move `server/db.ts` to a managed PostgreSQL database and add a shared room-routing layer.
