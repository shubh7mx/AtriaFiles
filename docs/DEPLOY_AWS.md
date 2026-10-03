# AtriaFiles AWS Production Deployment & Operations Guide

This guide documents the complete operations runbook for running **AtriaFiles** on an AWS EC2 instance (Ubuntu 24.04 LTS).

---

## 1. System Architecture & Port Mapping

| Service | Container Name | Bound Ports | Purpose | Memory Limit |
| :--- | :--- | :--- | :--- | :--- |
| **Caddy** | `atriafiles-caddy` | `0.0.0.0:80`, `0.0.0.0:443` | Reverse proxy, TLS, security headers | 128 MB |
| **Backend API** | `atriafiles-api` | `127.0.0.1:3000` | REST API, WebSocket handler (`/ws`) | 768 MB |
| **PostgreSQL** | `atriafiles-postgres`| `127.0.0.1:5432` | Primary database | 1536 MB |
| **LiveKit SFU** | `atriafiles-livekit` | `127.0.0.1:7880` *(disabled)* | WebRTC audio engine (`--profile voice`) | 512 MB |

---

## 2. Directory Layout on Server (`/home/ubuntu/atriafiles`)

```
/home/ubuntu/atriafiles/
├── .env.production          # Production secrets (chmod 600)
├── Caddyfile                # Web & proxy configuration
├── docker-compose.prod.yml  # Production containers
├── Dockerfile               # Multi-stage API image
├── apps/web/dist/           # Pre-rendered web client static files
└── scripts/
    ├── deploy.sh            # Zero-downtime deployment script
    ├── backup.sh            # Age-encrypted database backup script
    └── restore.sh           # Database restoration script
```

---

## 3. Routine Operations

### Deploying an Update
```bash
cd /home/ubuntu/atriafiles
./scripts/deploy.sh main
```

### Rolling Back to Previous Version
```bash
docker tag atriafiles/api:previous atriafiles/api:latest
docker compose -f docker-compose.prod.yml up -d api
```

### Creating Admin Account
```bash
docker compose -f docker-compose.prod.yml exec -it api npm run admin:create -- admin@atria.edu
```

### Taking a Database Backup
```bash
./scripts/backup.sh
```

---

## 4. Secret Management & Critical Invariants

⚠️ **CRITICAL: `EMAIL_HMAC_SECRET` CANNOT BE ROTATED!**
- `EMAIL_HMAC_SECRET` creates the salted one-way hashes for all student email addresses.
- If `EMAIL_HMAC_SECRET` is changed or lost, all existing accounts, session identities, and admin authorizations become permanently detached and unrecoverable.
- **Always store `EMAIL_HMAC_SECRET` in an offline password manager.**

### Rotating `SESSION_SECRET` or `SMTP_PASS`
1. Edit `/home/ubuntu/atriafiles/.env.production`
2. Restart the API container:
   ```bash
   docker compose -f docker-compose.prod.yml restart api
   ```
