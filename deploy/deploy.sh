#!/usr/bin/env bash
# Sube Plastifiesta a producción. Se corre EN SU MÁQUINA desde la raíz del repositorio:
#   bash deploy/deploy.sh
# Compila aquí (el servidor de 512 MB no compila), sube por rsync y reinicia con pm2.
# Pide la contraseña del servidor UNA sola vez (reusa la conexión SSH).
# Antes de reiniciar saca un respaldo de la base; las migraciones pendientes corren solas al arrancar.
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${HOST:-root@104.236.254.247}"
APP=/root/plastifiesta
WEB=/var/www/plastifiesta
SOCK=/tmp/plastifiesta-deploy-ssh
SSH="ssh -o ControlPath=$SOCK"

echo "== Compilando backend y frontend =="
(cd backend && npm run build)
(cd frontend && npm run build)

echo "== Conectando (escriba la contraseña del servidor) =="
ssh -o ControlMaster=yes -o ControlPersist=10m -o ControlPath=$SOCK -fN "$HOST"
trap 'ssh -o ControlPath=$SOCK -O exit "$HOST" 2>/dev/null' EXIT

$SSH "$HOST" "node -e 'const [a,b]=process.versions.node.split(\".\").map(Number); process.exit(a>20||(a===20&&b>=19)?0:1)'" \
  || { echo "ERROR: el servidor necesita Node 20.19 o más nuevo (TypeORM)." >&2; exit 1; }
$SSH "$HOST" "test -f $APP/backend/.env" \
  || { echo "ERROR: falta $APP/backend/.env en el servidor (ver DEPLOY.md, paso 3)." >&2; exit 1; }

echo "== 1/4 Archivos de despliegue y respaldo previo =="
rsync -az -e "$SSH" deploy/ "$HOST:$APP/deploy/"
$SSH "$HOST" "bash $APP/deploy/respaldo.sh"

echo "== 2/4 Backend =="
rsync -az --delete -e "$SSH" backend/dist/ "$HOST:$APP/backend/dist/"
rsync -az -e "$SSH" backend/package.json backend/package-lock.json "$HOST:$APP/backend/"
$SSH "$HOST" "cd $APP/backend && npm ci --omit=dev --no-audit --no-fund"
$SSH "$HOST" "pm2 describe plastifiesta-api >/dev/null 2>&1 && pm2 restart plastifiesta-api --update-env || (pm2 start $APP/deploy/ecosystem.config.cjs && pm2 save)"

echo "== 3/4 Frontend =="
$SSH "$HOST" "mkdir -p $WEB"
rsync -az --delete -e "$SSH" frontend/dist/ "$HOST:$WEB/"

echo "== 4/4 Revisión =="
# La API tarda unos segundos en arrancar (y en correr migraciones): se espera hasta 60 s.
$SSH "$HOST" "for i in \$(seq 1 30); do c=\$(curl -s -o /dev/null -w '%{http_code}' localhost:3003/api/alertas); [ \"\$c\" = 401 ] && break; sleep 2; done; pm2 logs plastifiesta-api --lines 15 --nostream; echo \"API: \$c (401 = responde)\""
echo "== Listo: https://plastifiesta.104.236.254.247.sslip.io =="
