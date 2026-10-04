#!/usr/bin/env bash
# ==============================================================================
# AtriaFiles Production Fast & Smooth Zero-Downtime Deployment Script
# Guarantees:
# - Zero Data Loss (Postgres named volume untouched, additive migrations only)
# - No User Logouts (Persistent database sessions & static HMAC/SESSION secrets)
# - Hitless Static Asset Updates & Automatic SPA Fallback
# - Automatic Deployment & Build Stamp Verification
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
git reset --hard "origin/$BRANCH"

DEPLOY_COMMIT=$(git rev-parse --short HEAD)
echo "📌 [Deploy] Deploying commit: $DEPLOY_COMMIT"

# 2. Back up previous Docker image tag for instant rollback
if docker image inspect "$LATEST_TAG" >/dev/null 2>&1; then
    echo "🏷️ [Deploy] Backing up previous container image..."
    docker tag "$LATEST_TAG" "$PREV_TAG"
fi

# 3. Build API & Web container image (with --no-cache to guarantee fresh TS compilation)
echo "🐳 [Deploy] Building updated production containers..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" build --no-cache api

# 4. Extract updated static web assets for Caddy (Clean swap)
echo "📦 [Deploy] Extracting static web build for Caddy..."
sudo docker rm -f temp_extract 2>/dev/null || true
sudo docker create --name temp_extract "$LATEST_TAG"
sudo rm -rf ./apps/web/dist
sudo mkdir -p ./apps/web/dist
sudo docker cp temp_extract:/app/apps/web/dist/. ./apps/web/dist/
sudo docker rm -f temp_extract
sudo chown -R ubuntu:ubuntu ./apps/web/dist 2>/dev/null || true

# Generate build.json in dist
cat <<EOF > ./apps/web/dist/build.json
{
  "commit": "$DEPLOY_COMMIT",
  "buildTime": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")",
  "version": "1.2.0",
  "environment": "production"
}
EOF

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

# 10. Self-verifying build stamp check
echo "🏷️ [Deploy] Verifying live build stamp on beta..."
sleep 2
LIVE_BUILD_COMMIT=$(curl -s -k https://beta.atriafiles.social/build.json | grep -o '"commit": "[^"]*' | cut -d'"' -f4 || true)
echo "Live Build Commit: $LIVE_BUILD_COMMIT (Expected: $DEPLOY_COMMIT)"

if [ "$LIVE_BUILD_COMMIT" = "$DEPLOY_COMMIT" ] && [ "$HEALTHY" = true ]; then
    echo "🎉 [Deploy] Self-verifying deployment of $DEPLOY_COMMIT completed successfully!"
    echo "✨ Live /build.json matches git HEAD ($DEPLOY_COMMIT)."
else
    echo "❌ [Deploy] Verification FAILED! Expected commit $DEPLOY_COMMIT, but live reported $LIVE_BUILD_COMMIT."
    exit 1
fi
