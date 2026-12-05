'use strict';
/**
 * Importa jugadores al roster (minecraft_players) desde un JSON.
 *
 * Uso: node scripts/import-players.js <archivo.json>
 * Acepta: ["Nombre1", "Nombre2"] o [{ "username": "Nombre", "xuid": "..." }]
 *
 * Los jugadores importados quedan como "offline" (last_seen antiguo) hasta que
 * vuelvan a entrar al servidor; el addon los actualiza automáticamente.
 * Usa inserciones por lote para que sea rápido contra Neon.
 */

const fs = require('fs');
const path = require('path');
const db = require('../src/config/database');
const { genId } = require('../src/modules/auth/auth.service');

const CHUNK = 200;
const OFFLINE_AT = new Date('2020-01-01T00:00:00Z');

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('Uso: node scripts/import-players.js <archivo.json>');
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  if (!Array.isArray(raw)) throw new Error('El JSON debe ser un arreglo');

  const cleaned = [];
  const seen = new Set();
  for (const entry of raw) {
    const username = String(
      typeof entry === 'string'
        ? entry
        : (entry && (entry.username || entry.player || entry.name)) || ''
    ).trim();
    const xuid = entry && typeof entry === 'object' && entry.xuid != null ? String(entry.xuid) : null;
    if (username.length < 2 || username.length > 32) continue;
    const key = username.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push({ username, xuid });
  }

  await db.initDB();

  const before = await db.get('SELECT COUNT(*)::int AS n FROM minecraft_players');
  const beforeCount = before ? before.n : 0;

  for (let i = 0; i < cleaned.length; i += CHUNK) {
    const batch = cleaned.slice(i, i + CHUNK);
    const params = [];
    const rows = batch.map((p) => {
      params.push(genId('mcp'), p.username, p.xuid, OFFLINE_AT);
      return '(?, ?, ?, CURRENT_TIMESTAMP, ?, 1)';
    });
    await db.run(
      `INSERT INTO minecraft_players (id, username, xuid, first_seen, last_seen, join_count)
       VALUES ${rows.join(', ')}
       ON CONFLICT (LOWER(username)) DO UPDATE
         SET xuid = COALESCE(minecraft_players.xuid, EXCLUDED.xuid)`,
      params
    );
  }

  const after = await db.get('SELECT COUNT(*)::int AS n FROM minecraft_players');
  const afterCount = after ? after.n : 0;

  console.log(`Roster importado: ${afterCount - beforeCount} nuevos (${cleaned.length} procesados, total ${afterCount}).`);
  await db.closeDB();
}

main().catch(async (err) => {
  console.error('Error:', err.message);
  try { await db.closeDB(); } catch { /* ignore */ }
  process.exit(1);
});
