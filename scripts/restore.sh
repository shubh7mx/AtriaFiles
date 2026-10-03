#!/usr/bin/env bash
# ==============================================================================
# AtriaFiles Database Restore Script
# Usage: ./scripts/restore.sh <path_to_dump_file>
# ==============================================================================
set -euo pipefail

BACKUP_INPUT="${1:-}"

if [ -z "$BACKUP_INPUT" ] || [ ! -f "$BACKUP_INPUT" ]; then
    echo "❌ Usage: $0 <path_to_dump_or_age_file>"
    exit 1
fi

RESTORE_FILE="$BACKUP_INPUT"
TEMP_DECRYPTED=""

# Decrypt if .age file
if [[ "$BACKUP_INPUT" == *.age ]]; then
    TEMP_DECRYPTED="/tmp/restore_$(date +%s).dump"
    echo "🔓 [Restore] Decrypting age backup file..."
    read -rsp "Enter age private key or path to identity file: " KEY_PATH
    echo ""
    age -d -i "$KEY_PATH" "$BACKUP_INPUT" > "$TEMP_DECRYPTED"
    RESTORE_FILE="$TEMP_DECRYPTED"
fi

echo "⚠️ WARNING: This will overwrite the current database!"
read -rp "Are you sure you want to proceed? (yes/no): " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
    echo "❌ Restore aborted."
    [ -n "$TEMP_DECRYPTED" ] && rm -f "$TEMP_DECRYPTED"
    exit 0
fi

echo "🗄️ [Restore] Restoring database..."
docker compose -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres \
  pg_restore -U "${POSTGRES_USER:-atrifiles}" -d "${POSTGRES_DB:-atrifiles}" --clean --if-exists < "$RESTORE_FILE"

[ -n "$TEMP_DECRYPTED" ] && rm -f "$TEMP_DECRYPTED"
echo "🎉 [Restore] Database restored successfully!"
