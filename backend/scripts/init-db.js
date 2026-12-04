#!/usr/bin/env node
/**
 * Initialise / restaure la base : exécute infra/db/init_db.sql sur $DATABASE_URL.
 * Équivalent Node de infra/db/bootstrap_db.sh (utile quand psql n'est pas installé).
 *
 *   DATABASE_URL=postgres://... npm run db:init
 *   npm run db:init -- chemin/vers/fichier.sql
 */
const fs = require('fs');
const path = require('path');
const { createPool } = require('../src/db');

const sqlFile = process.argv[2] || path.resolve(__dirname, '../../infra/db/init_db.sql');

async function main() {
  const sql = fs.readFileSync(sqlFile, 'utf8');
  const pool = createPool();
  try {
    await pool.query(sql);
    const { rows } = await pool.query(
      'SELECT (SELECT COUNT(*) FROM projects)::int AS projects, (SELECT COUNT(*) FROM tasks)::int AS tasks'
    );
    console.log(`Base initialisée : ${rows[0].projects} projets, ${rows[0].tasks} tâches`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Échec de l\'initialisation :', err.message);
  process.exit(1);
});
