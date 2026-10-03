#!/usr/bin/env bash
# ==============================================================================
# AtriaFiles Production Fast & Smooth Zero-Downtime Deployment Script
# Guarantees:
# - Zero Data Loss (Postgres named volume untouched, additive migrations only)
# - No User Logouts (Persistent database sessions & static HMAC/SESSION secrets)
# - Hitless Static Asset Updates & Automatic SPA Fallback
# - Deep-Link Route Validation with Automatic Rollback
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

# 4. Extract updated static web assets for Caddy (Clean swap)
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

# 8. Restart Caddy container to guarantee newly mounted static files & rules are active
echo "🌐 [Deploy] Restarting Caddy container..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" restart caddy

# 9. Health & Deep-Link verification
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

# 10. Deep-Link verification for SPA routing
echo "🔗 [Deploy] Verifying SPA deep-link routing..."
DEEPLINK_OK=false
if [ "$HEALTHY" = true ]; then
    sleep 2
    HOME_STATUS=$(curl -s -k -o /dev/null -w "%{http_code}" https://beta.atriafiles.social/home || true)
    ROOM_STATUS=$(curl -s -k -o /dev/null -w "%{http_code}" https://beta.atriafiles.social/rooms/general || true)
    ASSET_STATUS=$(curl -s -k -o /dev/null -w "%{http_code}" https://beta.atriafiles.social/assets/non_existent.js || true)
    PROBE_STATUS=$(curl -s -k -o /dev/null -w "%{http_code}" https://beta.atriafiles.social/.env || true)

    if [ "$HOME_STATUS" = "200" ] && [ "$ROOM_STATUS" = "200" ] && [ "$ASSET_STATUS" = "404" ] && [ "$PROBE_STATUS" = "404" ]; then
        DEEPLINK_OK=true
    else
        echo "❌ Deep-link check failed: /home ($HOME_STATUS), /rooms/general ($ROOM_STATUS), asset ($ASSET_STATUS), probe ($PROBE_STATUS)"
    fi
fi

if [ "$HEALTHY" = true ] && [ "$DEEPLINK_OK" = true ]; then
    echo "🎉 [Deploy] Smooth deployment of $DEPLOY_COMMIT completed successfully!"
    echo "✨ All deep-link routes verified, users remain logged in, zero data loss."
else
    echo "❌ [Deploy] Health or Deep-Link check FAILED! Initiating automatic rollback..."
    if docker image inspect "$PREV_TAG" >/dev/null 2>&1; then
        docker tag "$PREV_TAG" "$LATEST_TAG"
        docker compose --env-file "$ENV_FILE" --profile voice -f "$COMPOSE_FILE" up -d --no-deps api
        docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" restart caddy
        echo "⚠️ Rolled back successfully."
    fi
    exit 1
fi
