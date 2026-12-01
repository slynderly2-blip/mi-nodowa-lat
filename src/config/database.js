'use strict';

/** PostgreSQL connection and query helpers for Neon. */
const fs = require('fs');
const path = require('path');
const { AsyncLocalStorage } = require('async_hooks');
const cfg = require('./index');

const transactionClient = new AsyncLocalStorage();
let pool;

function getExecutor() {
  if (!pool) throw new Error('Database not initialized. Call initDB() first.');
  return transactionClient.getStore() || pool;
}

function toPostgres(sql) {
  let parameterIndex = 0;
  return sql
    .replace(/([a-z_][a-z0-9_]*)\s*=\s*\?\s+COLLATE\s+NOCASE/gi, 'LOWER($1) = LOWER(?)')
    .replace(/([a-z_][a-z0-9_]*)\s+LIKE\s+\?\s+COLLATE\s+NOCASE/gi, '$1 ILIKE ?')
    .replace(/\s+COLLATE\s+NOCASE/gi, '')
    .replace(/datetime\('now'\)/gi, 'CURRENT_TIMESTAMP')
    .replace(/\bLIKE\b/gi, 'ILIKE')
    .replace(/\?/g, () => `$${++parameterIndex}`);
}

async function query(sql, params = []) {
  const result = await getExecutor().query(toPostgres(sql), params);
  return result.rows;
}

async function get(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] ?? null;
}

async function run(sql, params = []) {
  const result = await getExecutor().query(toPostgres(sql), params);
  return { changes: result.rowCount || 0 };
}

async function transaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const value = await transactionClient.run(client, callback);
    await client.query('COMMIT');
    return value;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

function getPool() {
  if (!pool) throw new Error('Database not initialized. Call initDB() first.');
  return pool;
}

async function initDB() {
  if (pool) return pool;
  if (!cfg.db.url) throw new Error('DATABASE_URL is required to connect to Neon PostgreSQL.');

  const { Pool } = require('pg');
  pool = new Pool({
    connectionString: cfg.db.url,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on('error', (error) => console.error('[DB] Unexpected PostgreSQL pool error:', error.message));

  await pool.query('SELECT 1');
  const schemaPath = path.join(__dirname, '../../migrations/postgres_schema.sql');
  await pool.query(fs.readFileSync(schemaPath, 'utf8'));
  console.log('[DB] Neon PostgreSQL connected; schema is ready.');
  return pool;
}

async function closeDB() {
  if (!pool) return;
  await pool.end();
  pool = null;
}

module.exports = { initDB, query, get, run, transaction, closeDB };
