const { Pool } = require('pg');

/**
 * Active SSL pour les bases distantes (Render) et le désactive en local
 * (Docker Compose, Kubernetes). Forçable avec DATABASE_SSL=true|false.
 */
function sslConfig(connectionString) {
  if (process.env.DATABASE_SSL === 'true') return { rejectUnauthorized: false };
  if (process.env.DATABASE_SSL === 'false') return false;
  return /render\.com/.test(connectionString || '') ? { rejectUnauthorized: false } : false;
}

function createPool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    throw new Error('DATABASE_URL non définie');
  }
  return new Pool({ connectionString, ssl: sslConfig(connectionString), max: 5 });
}

module.exports = { createPool, sslConfig };
