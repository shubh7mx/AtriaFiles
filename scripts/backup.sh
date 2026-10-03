#!/usr/bin/env bash
# ==============================================================================
# AtriaFiles Database Backup Script (Custom Format + Age Encryption)
# Usage: ./scripts/backup.sh
# ==============================================================================
set -euo pipefail

BACKUP_DIR="/var/backups/atriafiles"
TIMESTAMP=$(date -u +"%Y%m%d_%H%M%SZ")
BACKUP_FILE="${BACKUP_DIR}/atriafiles_db_${TIMESTAMP}.dump"
ENCRYPTED_FILE="${BACKUP_FILE}.age"
AGE_PUBKEY_FILE="/home/ubuntu/.config/atriafiles/backup_pubkey.txt"

mkdir -p "$BACKUP_DIR"

echo "📦 [Backup] Creating database dump..."
docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres \
  pg_dump -U "${POSTGRES_USER:-atrifiles}" -F c -b "${POSTGRES_DB:-atrifiles}" > "$BACKUP_FILE"

# Encrypt with age if public key exists
if [ -f "$AGE_PUBKEY_FILE" ] && command -v age >/dev/null; then
    echo "🔒 [Backup] Encrypting dump with age public key..."
    age -R "$AGE_PUBKEY_FILE" -o "$ENCRYPTED_FILE" "$BACKUP_FILE"
    rm -f "$BACKUP_FILE"
    echo "✅ [Backup] Encrypted backup created: $ENCRYPTED_FILE"
else
    echo "⚠️ [Backup] Age key not found; storing raw dump: $BACKUP_FILE"
fi

# Rotate backups older than 14 days
echo "🧹 [Backup] Rotating backups older than 14 days..."
find "$BACKUP_DIR" -type f -name "atriafiles_db_*" -mtime +14 -delete

echo "🎉 [Backup] Backup completed successfully."
