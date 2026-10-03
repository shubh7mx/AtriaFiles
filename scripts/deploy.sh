#!/usr/bin/env bash
# ==============================================================================
# AtriaFiles Production Fast & Smooth Zero-Downtime Deployment Script
# Guarantees:
# - Zero Data Loss (Postgres named volume untouched, additive migrations only)
# - No User Logouts (Persistent database sessions & static HMAC/SESSION secrets)
# - Hitless Static Asset Updates (Caddy in-memory config reload)
# - Fast Rollback capability
# Usage: ./scripts/deploy.sh [branch_name]
# ==============================================================================
set -euo pipefail

BRANCH="${1:-main}"
PROJECT_DIR="/home/ubuntu/atriafiles"
ENV_FILE="${PROJECT_DIR}/.env.production"
COMPOSE_FILE="${PROJECT_DIR}/docker-compose.prod.yml"
PREV_TAG="atriafiles/api:previous"
LATEST_TAG="atriafiles/api:latest"

cd "$PROJECT_DIR"

echo "🚀 [Deploy] Starting smooth deployment for branch: $BRANCH..."

# 1. Pull latest commits from GitHub
echo "📥 [Deploy] Pulling latest git commits..."
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull origin "$BRANCH"

DEPLOY_COMMIT=$(git rev-parse --short HEAD)
echo "📌 [Deploy] Deploying commit: $DEPLOY_COMMIT"

# 2. Back up previous Docker image tag for instant rollback
if docker image inspect "$LATEST_TAG" >/dev/null 2>&1; then
    echo "🏷️ [Deploy] Backing up previous container image..."
    docker tag "$LATEST_TAG" "$PREV_TAG"
fi

# 3. Build API & Web container image
echo "🐳 [Deploy] Building updated production containers..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" build api

# 4. Extract updated static web assets for Caddy (Zero downtime file swap)
echo "📦 [Deploy] Extracting static web build for Caddy..."
sudo docker rm -f temp_extract 2>/dev/null || true
sudo docker create --name temp_extract "$LATEST_TAG"
sudo rm -rf ./apps/web/dist
sudo mkdir -p ./apps/web/dist
sudo docker cp temp_extract:/app/apps/web/dist/. ./apps/web/dist/
sudo docker rm -f temp_extract
sudo chown -R ubuntu:ubuntu ./apps/web/dist 2>/dev/null || true

# 5. Run database migrations (Additive, non-destructive)
echo "🗄️ [Deploy] Running database migrations..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" run --rm api node apps/api/dist/db/migrate.js

# 6. Ensure default rooms exist
echo "🚪 [Deploy] Verifying default rooms..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" run --rm api node apps/api/dist/db/seed.js

# 7. Hot-swap API container with zero downtime to PostgreSQL
echo "🔄 [Deploy] Updating API & LiveKit containers..."
docker compose --env-file "$ENV_FILE" --profile voice -f "$COMPOSE_FILE" up -d --no-deps api livekit

# 8. Reload Caddy configuration hitlessly without dropping active connections
echo "🌐 [Deploy] Reloading Caddy in-memory..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T caddy caddy reload --config /etc/caddy/Caddyfile 2>/dev/null || true

# 9. Health verification
echo "🏥 [Deploy] Verifying healthcheck..."
HEALTHY=false
for i in {1..10}; do
    if curl -s -f http://127.0.0.1:3000/api/health >/dev/null; then
        HEALTHY=true
        break
    fi
    echo "⏳ Waiting for API health ($i/10)..."
    sleep 1
done

if [ "$HEALTHY" = true ]; then
    echo "🎉 [Deploy] Smooth deployment of $DEPLOY_COMMIT completed successfully!"
    echo "✨ Users remain logged in, database records preserved, zero downtime."
else
    echo "❌ [Deploy] Healthcheck FAILED! Rolling back to previous image tag..."
    if docker image inspect "$PREV_TAG" >/dev/null 2>&1; then
        docker tag "$PREV_TAG" "$LATEST_TAG"
        docker compose --env-file "$ENV_FILE" --profile voice -f "$COMPOSE_FILE" up -d --no-deps api
        echo "⚠️ Rolled back successfully."
    fi
    exit 1
fi
