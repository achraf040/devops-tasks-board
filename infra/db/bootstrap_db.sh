#!/usr/bin/env bash
# =====================================================================
# Initialise / restaure la base PostgreSQL à partir de init_db.sql
#   DATABASE_URL="postgres://user:pass@host:5432/db" ./infra/db/bootstrap_db.sh
#
# Cas d'usage : base Render Free Tier expirée (30 jours) -> voir README.
# Le script SQL est idempotent : il peut être rejoué sans doublons.
# =====================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SQL_FILE="$SCRIPT_DIR/init_db.sql"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "❌ DATABASE_URL n'est pas définie."
  echo "   Exemple : DATABASE_URL=\"postgres://...\" $0"
  exit 1
fi

# Les bases Render exigent SSL depuis l'extérieur
case "$DATABASE_URL" in
  *render.com*) [[ "$DATABASE_URL" == *sslmode=* ]] || DATABASE_URL="${DATABASE_URL}?sslmode=require" ;;
esac

if command -v psql >/dev/null 2>&1; then
  echo "🗄️  Exécution de init_db.sql avec psql..."
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$SQL_FILE"
  psql "$DATABASE_URL" -c "SELECT (SELECT COUNT(*) FROM projects) AS projets, (SELECT COUNT(*) FROM tasks) AS taches;"
else
  # Pas de psql (ex : Windows) -> équivalent Node.js
  echo "ℹ️  psql introuvable : utilisation du script Node (backend/scripts/init-db.js)"
  cd "$SCRIPT_DIR/../../backend"
  [ -d node_modules ] || npm ci --omit=dev
  DATABASE_URL="$DATABASE_URL" node scripts/init-db.js "$SQL_FILE"
fi

echo "✅ Base initialisée."
