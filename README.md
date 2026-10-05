# AtriaFiles

Anonymous, students-only community web app for **Atria** college.

- **HMAC-Only Identity**: Users sign in with a college email OTP, but the database only ever stores an HMAC hash. Real identity is never recorded.
- **Random Handles**: Everyone posts under an anonymous handle (e.g. `RedFox42`).
- **Liquid Glass 2026 Theme**: Translucent dark surfaces (`#0B0B10`), Apple-style glass highlights, red accent (`#FF3B30` to `#FF6961`).
- **Monorepo Architecture**:
  - `apps/web`: React 19 + Vite + TypeScript + Tailwind CSS v4 + Framer Motion + TanStack Query + React Router
  - `apps/api`: Node 20+ + Hono + `@hono/node-server` + Drizzle ORM + PostgreSQL + Nodemailer
  - `packages/shared`: Zod schemas and shared types used across web and api

---

## Prerequisites

Before starting, install the following on your machine:

1. **Node.js**: v20 or newer (`node -v` to verify)
2. **npm**: v10 or newer (`npm -v` to verify)
3. **Docker & Docker Compose**:
   - **Windows / Mac**: [Docker Desktop](https://www.docker.com/products/docker-desktop/)
   - **Linux**: Docker Engine + `docker-compose-plugin` (`docker compose version` to verify)

---

## Quick Start (All Platforms)

### 1. Install dependencies

Run from the root of the repository:

```bash
npm install
```

### 2. Start local infrastructure (PostgreSQL + Mailpit)

```bash
npm run db:up
```

This starts:
- **PostgreSQL 16** on `localhost:5432` (database: `atrifiles`, user: `atrifiles`, pass: `atrifiles`). Data persists in the `atrifiles_pgdata` Docker volume.
- **Mailpit Web UI** on [http://localhost:8025](http://localhost:8025) (SMTP on port `1025`). All outgoing OTP emails appear here instantly.

### 3. Start development servers

```bash
npm run dev
```

This automatically copies `.env.example` to `.env` (if missing) and starts both servers concurrently:
- **Web app**: [http://localhost:5173](http://localhost:5173)
- **API server**: [http://localhost:3000](http://localhost:3000) (with `tsx` hot reload)

Open [http://localhost:5173](http://localhost:5173) in your browser. You will see the **AtriaFiles** liquid glass landing page with live `GET /api/health` status showing green.

---

## Platform-Specific Run Guides

### Windows (PowerShell)

```powershell
# 1. Clone & enter
cd V:\AtriaFiles

# 2. Install dependencies
npm install

# 3. Start Docker services
npm run db:up

# 4. Start Web + API concurrently
npm run dev
```

If you encounter Docker permission issues on Windows, ensure Docker Desktop is running with WSL 2 backend enabled.

### macOS (Terminal)

```bash
# 1. Clone & enter
cd ~/Projects/AtriaFiles

# 2. Install dependencies
npm install

# 3. Start Docker services
npm run db:up

# 4. Start Web + API concurrently
npm run dev
```

### Linux (Ubuntu / Debian / Arch)

```bash
# 1. Clone & enter
cd ~/AtriaFiles

# 2. If Docker requires sudo, add your user to docker group first:
# sudo usermod -aG docker $USER && newgrp docker

# 3. Install dependencies
npm install

# 4. Start Docker services
npm run db:up

# 5. Start Web + API concurrently
npm run dev
```

---

## Useful Scripts

| Command | Description |
|---|---|
| `npm run dev` | Run web (`:5173`) and api (`:3000`) concurrently in watch mode |
| `npm run dev:web` | Run only the Vite web client |
| `npm run dev:api` | Run only the Hono API server |
| `npm run db:up` | Start PostgreSQL & Mailpit in Docker |
| `npm run db:down` | Stop Docker containers |
| `npm run db:logs` | Follow Docker container logs |
| `npm run db:reset` | Stop Docker containers and **wipe** the database volume |
| `npm run build` | Build all workspaces (`@atrifiles/shared`, `@atrifiles/api`, `@atrifiles/web`) |
| `npm run typecheck` | Run TypeScript strict check across all workspaces |
| `npm run lint` | Run ESLint across the whole repository |
| `npm run format` | Run Prettier across all files |

---

## Verification Checklist

1. **Web App**: Open [http://localhost:5173](http://localhost:5173) → Page loads with "AtriaFiles" title, liquid glass card, and sample handle `RedFox42`.
2. **API Health through Vite Proxy**: On the home page, the "API Health via Vite Proxy" card shows green `ONLINE` with `{ "ok": true, "time": "..." }`.
3. **Direct API Health**: Open [http://localhost:3000/api/health](http://localhost:3000/api/health) → returns JSON `{ "ok": true, "time": "<iso-timestamp>" }`.
4. **Mailpit UI**: Open [http://localhost:8025](http://localhost:8025) → Mailpit interface loads ready to capture OTP emails.
5. **Typecheck & Lint**: `npm run typecheck` and `npm run lint` both exit cleanly with 0 errors.
