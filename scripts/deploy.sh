#!/usr/bin/env bash
# ==============================================================================
# AtriaFiles Production Zero-Downtime Deployment Script
# Usage: ./scripts/deploy.sh [branch_name]
# ==============================================================================
set -euo pipefail

BRANCH="${1:-main}"
PROJECT_DIR="/home/ubuntu/atriafiles"
PREV_TAG="atriafiles/api:previous"
LATEST_TAG="atriafiles/api:latest"

cd "$PROJECT_DIR"

echo "🚀 [Deploy] Starting deployment for branch: $BRANCH..."

# 1. Fetch latest commits
echo "📥 [Deploy] Pulling latest changes from git..."
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull origin "$BRANCH"

DEPLOY_COMMIT=$(git rev-parse --short HEAD)
echo "📌 [Deploy] Deploying commit: $DEPLOY_COMMIT"

# 2. Tag previous image for fast rollback
if docker image inspect "$LATEST_TAG" >/dev/null 2>&1; then
    echo "🏷️ [Deploy] Backing up previous image tag..."
    docker tag "$LATEST_TAG" "$PREV_TAG"
fi

# 3. Build Web static client bundle
echo "📦 [Deploy] Building web static client bundle..."
npm ci
npm run build --workspace=@atrifiles/shared
npm run build --workspace=@atrifiles/web

# 4. Build API Docker image
echo "🐳 [Deploy] Building production API container..."
docker compose -f docker-compose.prod.yml build api

# 5. Run database migrations inside temporary container
echo "🗄️ [Deploy] Running database migrations..."
docker compose -f docker-compose.prod.yml run --rm api node apps/api/dist/db/migrate.js

# 6. Ensure default rooms exist
echo "🚪 [Deploy] Ensuring default rooms..."
docker compose -f docker-compose.prod.yml run --rm api node -e "
import { ensureDefaultRooms } from './apps/api/dist/lib/default-rooms.js';
const res = await ensureDefaultRooms();
console.log('Default rooms verified:', res);
"

# 7. Restart services gracefully
echo "🔄 [Deploy] Restarting api and caddy services..."
docker compose -f docker-compose.prod.yml up -d --remove-orphans

# 8. Health check verification
echo "🏥 [Deploy] Verifying service health..."
HEALTHY=false
for i in {1..15}; do
    if curl -s -f http://127.0.0.1:3000/api/health >/dev/null; then
        HEALTHY=true
        break
    fi
    echo "⏳ Waiting for API to become healthy ($i/15)..."
    sleep 2
done

if [ "$HEALTHY" = true ]; then
    echo "🎉 [Deploy] Deployment of $DEPLOY_COMMIT succeeded and verified healthy!"
    docker compose -f docker-compose.prod.yml exec -T caddy caddy reload --config /etc/caddy/Caddyfile || true
else
    echo "❌ [Deploy] Healthcheck FAILED! Initiating automatic rollback..."
    if docker image inspect "$PREV_TAG" >/dev/null 2>&1; then
        docker tag "$PREV_TAG" "$LATEST_TAG"
        docker compose -f docker-compose.prod.yml up -d api
        echo "⚠️ Rolled back to previous image tag."
    fi
    exit 1
fi
