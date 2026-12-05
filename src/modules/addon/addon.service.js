'use strict';
/**
 * src/modules/addon/addon.service.js
 * Endpoints del addon de Minecraft. Usa deliveries.manager para todo lo relacionado a entregas.
 */

const db      = require('../../config/database');
const manager = require('../deliveries/deliveries.manager');
const { genId } = require('../auth/auth.service');
const { BadRequest } = require('../../shared/errors');
const log     = require('../../shared/logger');

// GET /api/addon/get-balance
async function getBalance(playerName) {
  if (!playerName) return { ok: false, wallet: 0 };
  // Redundancia: cualquier jugador cuyo saldo se sincroniza queda en el roster,
  // aunque el evento de entrada se haya perdido o el addon se haya reiniciado.
  registerPlayer(playerName, null, { seen: true }).catch(() => {});
  const user = await db.get('SELECT wallet FROM users WHERE username = ? COLLATE NOCASE', [playerName]);
  return { ok: true, wallet: user?.wallet || 0 };
}

// ── Roster de jugadores reales (anti-usuarios fantasma) ───────────────────────
// join=true  -> el jugador entró (suma join_count)
// seen=true  -> se le vio hace poco (actualiza last_seen / "en línea")
// El sync histórico del marcador usa seen=false para NO marcarlos como online.
const OFFLINE_AT = new Date('2020-01-01T00:00:00Z');

async function registerPlayer(playerName, xuid, opts = {}) {
  const options = typeof opts === 'boolean' ? { join: opts } : (opts || {});
  const join = options.join === true;
  const seen = options.seen !== false;

  const name = String(playerName ?? '').trim();
  if (!name) return { ok: false, error: 'player requerido' };
  const xuidStr = xuid ? String(xuid) : null;

  const existing = await db.get(
    'SELECT id, xuid FROM minecraft_players WHERE username = ? COLLATE NOCASE',
    [name]
  );

  if (existing) {
    const sets = [];
    const params = [];
    if (seen) sets.push('last_seen = CURRENT_TIMESTAMP');
    if (join) sets.push('join_count = join_count + 1');
    if (xuidStr) { sets.push('xuid = COALESCE(?, xuid)'); params.push(xuidStr); }
    if (sets.length) {
      params.push(existing.id);
      await db.run(`UPDATE minecraft_players SET ${sets.join(', ')} WHERE id = ?`, params);
    }
    return { ok: true, username: name, created: false };
  }

  await db.run(
    `INSERT INTO minecraft_players (id, username, xuid, first_seen, last_seen, join_count)
     VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?, ?)
     ON CONFLICT DO NOTHING`,
    [genId('mcp'), name, xuidStr, seen ? new Date() : OFFLINE_AT, join ? 1 : 0]
  );
  return { ok: true, username: name, created: true };
}

async function registerPlayers(list, opts = {}) {
  if (!Array.isArray(list)) throw new BadRequest('players debe ser un array');
  const options = { join: opts.join === true, seen: opts.seen !== false };
  let saved = 0;
  for (const entry of list) {
    const name = typeof entry === 'string' ? entry : (entry?.player ?? entry?.name);
    const xuid = typeof entry === 'string' ? null : entry?.xuid;
    const res = await registerPlayer(name, xuid, options);
    if (res.ok) saved++;
  }
  return { ok: true, saved };
}

// El jugador salió del servidor: se marca offline de inmediato.
async function markPlayerOffline(playerName) {
  const name = String(playerName ?? '').trim();
  if (!name) return { ok: false, error: 'player requerido' };
  await db.run(
    'UPDATE minecraft_players SET last_seen = ? WHERE username = ? COLLATE NOCASE',
    [OFFLINE_AT, name]
  );
  return { ok: true };
}

// Lista pública que consume la web para el buscador del login (orden A-Z).
async function getKnownPlayers(limit = 500, q = '') {
  const parsed = parseInt(limit, 10);
  const lim = Math.max(1, Math.min(Number.isFinite(parsed) ? parsed : 500, 5000));
  const search = String(q || '').trim();
  const params = [];
  let where = '';
  if (search) { where = 'WHERE username LIKE ?'; params.push(`%${search}%`); }
  params.push(lim);
  const rows = await db.query(
    `SELECT username, xuid, first_seen, last_seen, join_count,
            CASE WHEN last_seen > (CURRENT_TIMESTAMP - INTERVAL '2 minutes') THEN 1 ELSE 0 END AS online
     FROM minecraft_players
     ${where}
     ORDER BY LOWER(username) ASC
     LIMIT ?`,
    params
  );
  const countRow = await db.get(
    `SELECT COUNT(*)::int AS n FROM minecraft_players ${where}`,
    search ? [`%${search}%`] : []
  );
  return { ok: true, total: countRow?.n ?? rows.length, players: rows };
}

// GET /api/addon/pending-deliveries
async function getPendingDeliveries(playerName) {
  if (!playerName) return { ok: true, deliveries: [] };
  const rows = await manager.getPending(playerName);
  return {
    ok: true,
    deliveries: rows.map(r => ({
      id:          r.id,
      productName: r.item_title,
      product:     r.item_title,
      description: r.item_category ? `Categoría: ${r.item_category}` : '',
      command:     r.command || '',
      commands:    r.command ? [r.command] : [],
      giveCoins:   r.give_coins || 0,
    }))
  };
}

// POST /api/addon/execute-delivery
// Nuevo endpoint único: marca DELIVERED atómicamente y devuelve el comando a ejecutar.
// Si ya fue procesada devuelve ok:false → addon NO ejecuta nada.
async function executeDelivery(deliveryId) {
  return manager.executeDelivery(deliveryId);
}

// POST /api/addon/ack-delivery  (legacy — no-op, kept for backwards compat)
function ackDelivery(deliveryId) {
  if (!deliveryId) throw new BadRequest('deliveryId requerido');
  log.info(`[Addon] ack (no-op) para ${deliveryId}`);
  return { ok: true };
}

// POST /api/addon/claim-delivery (legacy — no-op)
function claimDelivery(deliveryId) {
  if (!deliveryId) throw new BadRequest('deliveryId requerido');
  return { ok: true };
}

// POST /api/wallet/transfer
async function addonTransfer(fromUser, toUser, amount) {
  const amt = parseInt(amount, 10);
  if (!fromUser || !toUser) throw new BadRequest('fromUser y toUser requeridos');
  if (isNaN(amt) || amt <= 0) throw new BadRequest('amount debe ser mayor a 0');
  const fromName = String(fromUser).trim();
  const toName = String(toUser).trim();
  if (!fromName || !toName) throw new BadRequest('fromUser y toUser requeridos');
  if (fromName.toLowerCase() === toName.toLowerCase()) throw new BadRequest('No puedes enviarte a ti mismo');

  const sender = await db.get('SELECT id, wallet, username, linked FROM users WHERE username = ? COLLATE NOCASE', [fromName]);
  if (!sender) return { ok: false, error: 'Remitente no encontrado' };
  if (!sender.linked) return { ok: false, error: 'Verifica tu cuenta con /link para gastar NodoCoins' };
  if (sender.wallet < amt) return { ok: false, error: `Saldo insuficiente. Tienes ${sender.wallet} NC.` };

  let recipient;
  const transactionId = genId('tx');

  await db.transaction(async () => {
    recipient = await db.get('SELECT id, username FROM users WHERE username = ? COLLATE NOCASE', [toName]);
    if (!recipient) {
      await db.run(
        `INSERT INTO users (username, display_name, wallet, bank, linked, is_admin)
         VALUES (?, ?, 0, 0, 0, 0) ON CONFLICT DO NOTHING`,
        [toName, toName]
      );
      recipient = await db.get('SELECT id, username FROM users WHERE username = ? COLLATE NOCASE', [toName]);
    }
    if (!recipient) throw new BadRequest('No se pudo encontrar o crear el jugador destinatario');

    const debit = await db.run(
      'UPDATE users SET wallet = wallet - ? WHERE id = ? AND wallet >= ?',
      [amt, sender.id, amt]
    );
    if (!debit.changes) {
      const current = await db.get('SELECT wallet FROM users WHERE id = ?', [sender.id]);
      throw new BadRequest(`Saldo insuficiente. Tienes ${current?.wallet || 0} NC.`);
    }
    await db.run('UPDATE users SET wallet = wallet + ? WHERE id = ?', [amt, recipient.id]);
    await db.run(
      `INSERT INTO transactions (id, from_user, to_user, amount, type, note) VALUES (?, ?, ?, ?, 'TRANSFER', ?)`,
      [transactionId, sender.username, recipient.username, amt, `Transferencia: ${sender.username} → ${recipient.username}`]
    );
    await db.run(
      `INSERT INTO messages (id, from_user, to_user, subject, body, ref_id, ref_type)
       VALUES (?, 'SYSTEM', ?, ?, ?, ?, 'TRANSFER')`,
      [genId('msg'), sender.username, 'Transferencia enviada', `Enviaste ${amt} NC a ${recipient.username}.`, transactionId]
    );
    await db.run(
      `INSERT INTO messages (id, from_user, to_user, subject, body, ref_id, ref_type)
       VALUES (?, 'SYSTEM', ?, ?, ?, ?, 'TRANSFER')`,
      [genId('msg'), recipient.username, 'Transferencia recibida', `Recibiste ${amt} NC de ${sender.username}.`, transactionId]
    );
  });

  log.ok(`[Addon] Transfer: ${sender.username} → ${recipient.username} = ${amt} NC`);
  return { ok: true };
}

module.exports = {
  getBalance, getPendingDeliveries, executeDelivery, claimDelivery, ackDelivery, addonTransfer,
  registerPlayer, registerPlayers, markPlayerOffline, getKnownPlayers,
};
