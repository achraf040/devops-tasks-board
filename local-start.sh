#!/usr/bin/env bash
# =====================================================================
# Lancement local avec Docker Compose (frontend + backend + PostgreSQL)
#   ./local-start.sh          démarre (build + up)
#   ./local-start.sh --reset  repart d'une base vide (supprime le volume)
#   ./local-start.sh --stop   arrête tout
#   Ports configurables : BACKEND_PORT, FRONTEND_PORT, DB_PORT
# =====================================================================
set -euo pipefail

cd "$(dirname "$0")"
COMPOSE="docker compose -f infra/docker/docker-compose.yml"
# Ports de la machine hôte, modifiables : BACKEND_PORT=3001 ./local-start.sh
export BACKEND_PORT="${BACKEND_PORT:-3000}" FRONTEND_PORT="${FRONTEND_PORT:-5173}" DB_PORT="${DB_PORT:-5432}"

if ! docker info >/dev/null 2>&1; then
  echo "❌ Docker ne répond pas : lance Docker Desktop puis réessaie."
  exit 1
fi

case "${1:-}" in
  --stop)
    $COMPOSE down
    echo "✅ Application arrêtée."
    exit 0
    ;;
  --reset)
    echo "♻️  Suppression des conteneurs et du volume de la base..."
    $COMPOSE down -v
    ;;
esac

echo "🐳 Build et démarrage des conteneurs..."
$COMPOSE up -d --build

echo "⏳ Attente du backend..."
for i in $(seq 1 30); do
  if curl -fs http://localhost:$BACKEND_PORT/ready >/dev/null 2>&1; then
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "❌ Le backend ne répond pas. Logs :"
    $COMPOSE logs --tail=30 backend
    exit 1
  fi
  sleep 2
done

$COMPOSE ps
echo
echo "✅ Application démarrée"
echo "   Frontend : http://localhost:$FRONTEND_PORT"
echo "   Backend  : http://localhost:$BACKEND_PORT/health"
echo "   Tâches   : http://localhost:$BACKEND_PORT/tasks"
echo "   Arrêt    : ./local-start.sh --stop"
