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
  const user = await db.get('SELECT wallet FROM users WHERE username = ? COLLATE NOCASE', [playerName]);
  return { ok: true, wallet: user?.wallet || 0 };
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

  const sender = await db.get('SELECT id, wallet, username FROM users WHERE username = ? COLLATE NOCASE', [fromName]);
  if (!sender) return { ok: false, error: 'Remitente no encontrado' };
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

module.exports = { getBalance, getPendingDeliveries, executeDelivery, claimDelivery, ackDelivery, addonTransfer };
