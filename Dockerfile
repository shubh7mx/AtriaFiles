# ==============================================================================
# AtriaFiles Production Multi-Stage Dockerfile
# ==============================================================================

# 1. Builder Stage
FROM node:22-alpine AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy package manifests
COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY apps/api/package*.json ./apps/api/
COPY apps/web/package*.json ./apps/web/

# Install all dependencies (including devDependencies for build)
RUN npm ci

# Copy source trees and tsconfigs
COPY tsconfig*.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
COPY apps/web ./apps/web

# Build shared package first, then api and web
RUN npm run build --workspace=@atrifiles/shared
RUN npm run build --workspace=@atrifiles/api
RUN npm run build --workspace=@atrifiles/web

# Prune devDependencies for lean production image
RUN npm prune --omit=dev

# ------------------------------------------------------------------------------
# 2. Production API Runtime Stage
# ------------------------------------------------------------------------------
FROM node:22-alpine AS api

WORKDIR /app

# Run as non-root user for security
USER node

# Copy package manifests
COPY --chown=node:node package*.json ./
COPY --chown=node:node packages/shared/package*.json ./packages/shared/
COPY --chown=node:node apps/api/package*.json ./apps/api/

# Copy node_modules from builder (hoisted monorepo)
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --chown=node:node --from=builder /app/apps/api/dist ./apps/api/dist
COPY --chown=node:node --from=builder /app/apps/api/drizzle ./apps/api/drizzle
COPY --chown=node:node --from=builder /app/apps/web/dist ./apps/web/dist

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "apps/api/dist/index.js"]
