<div align="center">

<img src="apps/web/public/logo.svg" alt="AtriaFiles" width="88" height="88" />

# AtriaFiles_

**A private, real-time network for Atria students.**

Anonymous confessions · live campus rooms · voice channels · squad formation · share cards

[![Live](https://img.shields.io/badge/live-atriafiles.social-E5202F?style=flat-square)](https://atriafiles.social)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

[Live site](https://atriafiles.social) · [Rules](https://atriafiles.social/rules) · [Privacy Center](https://atriafiles.social/privacy-center) · [Security](https://atriafiles.social/security)

</div>

---

<img src="docs/screenshots/landing.png" alt="AtriaFiles landing page" width="100%" />

---

## Why it exists

Campus conversation is scattered across group chats that die every semester, anonymous confession pages that leak identities, and project boards that nobody checks. AtriaFiles puts all of it in one place — with a privacy model designed before the first line of code, not bolted on afterwards.

- **Students only** — sign-in is restricted to college email domains plus an admin-approved allowlist for first-year students.
- **Anonymous by default** — you post under a generated pseudonym handle. Your real identity is never part of a public response.
- **Real-time everything** — messages, reactions, presence counts and typing indicators arrive over WebSockets with no refresh.
- **Built to be verified** — every claim in this README is backed by an automated check in `npm run guard`.

---

## What's inside

### Campus home

A single feed with the hottest confession, quick actions and live campus pulse.

<img src="docs/screenshots/home.png" alt="Campus home feed" width="100%" />

### Real-time rooms

Grouped channels with reply threads, emoji reactions, read receipts, typing indicators and a voice channel per room.

<img src="docs/screenshots/chat.png" alt="Real-time chat room" width="100%" />

<table>
<tr>
<td width="50%"><img src="docs/screenshots/rooms.png" alt="Rooms directory" /></td>
<td width="50%"><img src="docs/screenshots/confessions.png" alt="Anonymous confessions feed" /></td>
</tr>
<tr>
<td align="center"><sub><b>Rooms directory</b> — live online count per category</sub></td>
<td align="center"><sub><b>Confessions</b> — moderator-reviewed, gapless numbering</sub></td>
</tr>
</table>

### Squads and project collaboration

Post a project, set the team size, review join requests, and get a private squad chat plus voice room on acceptance.

<img src="docs/screenshots/collab.png" alt="Project collaboration board" width="100%" />

### Member stats and privacy controls

Karma, streaks, a 30-day karma progression graph and a 12-week activity heatmap — all computed from real events, not placeholders.

<img src="docs/screenshots/me.png" alt="Member stats dashboard" width="100%" />

<table>
<tr>
<td width="50%"><img src="docs/screenshots/settings.png" alt="Settings and privacy" /></td>
<td width="50%"><img src="docs/screenshots/privacy-center.png" alt="Privacy center" /></td>
</tr>
<tr>
<td align="center"><sub><b>Settings</b> — handle rotation, privacy matrix, data export</sub></td>
<td align="center"><sub><b>Privacy Center</b> — what we hold and who can see it</sub></td>
</tr>
</table>

### On a phone

<table>
<tr>
<td width="33%"><img src="docs/screenshots/home-mobile.png" alt="Mobile home" /></td>
<td width="33%"><img src="docs/screenshots/chat-mobile.png" alt="Mobile chat" /></td>
<td width="33%"><img src="docs/screenshots/confessions-mobile.png" alt="Mobile confessions" /></td>
</tr>
</table>

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│  Browser (React 19 + Vite + Tailwind v4 + TanStack Query)        │
│  · optimistic chat UI        · WebSocket client with reconnect   │
│  · LiveKit WebRTC client     · share-card preview                │
└───────────────┬──────────────────────────────┬───────────────────┘
                │ HTTPS /api/*                 │ wss://  /ws
┌───────────────▼──────────────────────────────▼───────────────────┐
│  Caddy  ·  automatic TLS  ·  security headers  ·  SPA fallback   │
└───────────────┬──────────────────────────────────────────────────┘
                │
┌───────────────▼──────────────────────────────────────────────────┐
│  Hono API (Node 20+)                                             │
│  · REST routes      · WebSocket hub      · rate limiting         │
│  · moderation engine· karma ledger       · share-card renderer   │
│  · Drizzle ORM      · Nodemailer         · LiveKit token issuing │
└───────────────┬──────────────────────────────┬───────────────────┘
                │                              │
        ┌───────▼────────┐             ┌───────▼────────┐
        │  PostgreSQL 16 │             │ LiveKit SFU    │
        └────────────────┘             └────────────────┘
```

### Monorepo layout

| Path | Purpose |
|---|---|
| `apps/web` | React 19 + Vite client, Tailwind CSS v4, Framer Motion, TanStack Query, React Router |
| `apps/api` | Hono API, WebSocket hub, Drizzle ORM, moderation, mailer, share-card renderer |
| `packages/shared` | Zod schemas, DTOs, API contract, brand assets shared by both sides |
| `scripts` | Guard suite, deep-link audit, layout audit, screenshot generation |
| `docs` | Design lock, privacy model, deploy runbook, security notes |

### Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 19, TypeScript (strict), Vite, Tailwind CSS v4, Framer Motion, TanStack Query, React Router |
| Backend | Node 20+, Hono, `@hono/node-server`, Drizzle ORM, Zod |
| Data | PostgreSQL 16 |
| Real-time | `ws` WebSocket hub (chat, reactions, presence, typing) |
| Voice | LiveKit SFU over WebRTC |
| Media | Satori + `@resvg/resvg-js` for server-rendered share cards |
| Email | Nodemailer over SMTP (Mailpit locally) |
| Infra | Docker, Caddy, AWS EC2, Cloudflare |

---

## Privacy model

Identity and content are deliberately separated.

- **Email is stored as an HMAC hash.** The plaintext address is used to send a one-time code and then discarded; it is never written to the users table.
- **Handles are generated, not chosen from identity.** Rotation is available on a cooldown so history can't be trivially stitched together.
- **Confession authorship never leaves the server.** Public confession responses carry no author id, handle or avatar, and the share-card renderer's input type has no field for them.
- **Moderators see reported content, not identities.** Administrative views apply small-cell suppression.
- **You can export and delete everything** from Settings.

The full breakdown lives in [docs/PRIVACY_MODEL.md](docs/PRIVACY_MODEL.md) and is mirrored on the live [Privacy Center](https://atriafiles.social/privacy-center).

---

## Share cards

Confessions and member cards render as real PNGs on the server — the modal previews the actual file you download, not an HTML approximation.

- **Formats:** 1080×1350 (4:5), 1080×1080 (1:1), 1080×1920 (9:16 story with safe zones)
- **Typography:** binary-search auto-fit picks the largest font size that fits the body box
- **Fonts bundled locally:** Space Grotesk, Inter, JetBrains Mono, Noto Sans Devanagari, plus Twemoji for emoji — no external font calls at render time
- **Templates:** Dark, Redacted, Minimal
- **Brand assets:** one shared logo module feeds both the navbar and the renderer, so a logo change updates both

Regenerate the full matrix and contact sheet:

```bash
npm run accept:share
```

---

## Quick start

**Prerequisites:** Node.js 20+, npm 10+, Docker with Compose.

```bash
# 1. Install dependencies
npm install

# 2. Start PostgreSQL 16 and LiveKit
npm run db:up

# 3. Start web + api with hot reload
npm run dev
```

| Service | URL |
|---|---|
| Web app | http://localhost:5173 |
| API | http://localhost:3000 |
| Health check | http://localhost:3000/api/health |
| PostgreSQL | `localhost:5434` (`atrifiles` / `atrifiles`) |
| LiveKit signaling | http://localhost:7880 |

`npm run dev` copies `.env.example` to `.env` on first run if it is missing.

### Platform notes

<details>
<summary><b>Windows</b></summary>

```powershell
npm install
npm run db:up
npm run dev
```

If Docker commands fail, confirm Docker Desktop is running with the WSL 2 backend.
</details>

<details>
<summary><b>macOS</b></summary>

```bash
npm install
npm run db:up
npm run dev
```
</details>

<details>
<summary><b>Linux</b></summary>

```bash
# If Docker needs sudo, add yourself to the group once:
# sudo usermod -aG docker $USER && newgrp docker

npm install
npm run db:up
npm run dev
```
</details>

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Web (`:5173`) + API (`:3000`) in watch mode |
| `npm run build` | Build all workspaces |
| `npm run typecheck` | TypeScript strict check across the monorepo |
| `npm test` | Vitest unit and integration suites |
| `npm run guard` | Full gate: placeholder scan, banned claims, routes, API contract, deep links, rhythm, SEO, leak scan, typecheck, tests, layout audit |
| `npm run qa:layout` | Playwright layout audit across 10 viewports × 12 routes |
| `npm run accept:share` | Render every share-card combination and build the contact sheet |
| `npm run readme:shots` | Seed demo data and regenerate `docs/screenshots` |
| `npm run deploy:verify` | Assert the live build commit matches local `HEAD` |
| `npm run db:up` / `db:down` | Start / stop PostgreSQL and LiveKit |
| `npm run db:reset` | Wipe the database volume and re-seed baseline data |

### The guard suite

`npm run guard` chains eleven independent gates and fails the build on the first regression:

```
purge:check → check:banned → routes:check → contract:check → deeplink:check
→ rhythm:check → seo:check → leak:check → typecheck → test → qa:layout
```

It catches placeholder code, banned marketing claims, broken navigation targets, frontend/backend contract drift, SEO file regressions, leaked secrets, and layout overflow at 320px through 1920px.

---

## Deployment

Production runs on a single AWS EC2 instance behind Cloudflare:

1. **Docker** builds a multi-stage image containing the API, the built web bundle and migrations.
2. **Caddy** terminates TLS with automatic ACME certificates and serves the SPA with security headers.
3. **Cloudflare** provides DNS, DDoS protection and Full (Strict) TLS to the origin.
4. **`deploy:verify`** compares the live `/build.json` commit to local `HEAD` so a deploy is never assumed to have landed.

Step-by-step instructions: [docs/DEPLOY_AWS.md](docs/DEPLOY_AWS.md) · Cloudflare setup: [docs/CLOUDFLARE_SETUP.md](docs/CLOUDFLARE_SETUP.md) · launch checklist: [docs/LAUNCH_RUNBOOK.md](docs/LAUNCH_RUNBOOK.md)

---

## Documentation

| Document | Contents |
|---|---|
| [DESIGN_LOCK.md](docs/DESIGN_LOCK.md) | Visual contract — tokens, spacing, motion rules |
| [PRIVACY_MODEL.md](docs/PRIVACY_MODEL.md) | What is stored, what is hashed, what is never collected |
| [SECURITY_NOTES.md](docs/SECURITY_NOTES.md) | Threat model and hardening decisions |
| [MOD_GUIDE.md](docs/MOD_GUIDE.md) | Moderator workflows and escalation |
| [INCIDENT_RESPONSE.md](docs/INCIDENT_RESPONSE.md) | Runbook for outages and abuse spikes |
| [FEATURE_STATUS.md](docs/FEATURE_STATUS.md) | Shipped, in-progress and out-of-scope features |
| [VOICE_SETUP.md](docs/VOICE_SETUP.md) | LiveKit configuration and capacity |

---

<div align="center">

**Independent student project. Not affiliated with, endorsed by, or sponsored by Atria Institute of Technology, Atria University, or any other institution.**

Institution names and marks belong to their respective owners and are used only to describe who this community is for.

</div>
