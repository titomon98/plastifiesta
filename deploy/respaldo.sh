#!/usr/bin/env bash
# Respaldo de la base de Plastifiesta (en el servidor, como root). Guarda los últimos 14 días.
# Cron diario a las 2:00 a. m. de Guatemala (08:00 UTC):
#   0 8 * * * bash /root/plastifiesta/deploy/respaldo.sh >> /root/plastifiesta/respaldos/respaldo.log 2>&1
set -euo pipefail
DIR=/root/plastifiesta/respaldos
mkdir -p "$DIR"
ARCHIVO="$DIR/plastifiesta_$(date -u +%F_%H%M).sql.gz"
# root entra a MySQL por socket (sin contraseña) en Ubuntu.
mysqldump --single-transaction --no-tablespaces --routines plastifiesta | gzip > "$ARCHIVO"
find "$DIR" -name 'plastifiesta_*.sql.gz' -mtime +14 -delete
echo "$(date -u +%FT%TZ) respaldo listo: $ARCHIVO ($(du -h "$ARCHIVO" | cut -f1))"
