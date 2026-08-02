#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/planificador-docente}"
APP_NAME="${APP_NAME:-planificador-docente}"
BRANCH="${BRANCH:-main}"

cd "$APP_DIR"

git fetch origin
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"

npm ci
npm run lint
npm run typecheck
npm run test:run

# E2E cloud requires una instancia Supabase local o de pruebas disponible en
# el host. CI los ejecuta siempre; habilitarlo aquí solo cuando exista esa
# infraestructura con RUN_E2E=1.
if [[ "${RUN_E2E:-0}" == "1" ]]; then
  npm run test:e2e
fi

npm run build

mkdir -p .next/standalone/public .next/standalone/.next
if [[ -d public ]]; then
  cp -a public/. .next/standalone/public/
fi
cp -a .next/static .next/standalone/.next/

pm2 startOrRestart "$APP_DIR/ecosystem.config.cjs" --update-env
pm2 save
curl --fail --silent --show-error --head http://127.0.0.1:3000 >/dev/null

echo "Despliegue de $APP_NAME terminado."
