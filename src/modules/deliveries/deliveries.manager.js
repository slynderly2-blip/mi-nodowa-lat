'use strict';

/** Centralized delivery lifecycle for purchases and Minecraft claims. */
const db = require('../../config/database');
const { genId } = require('../auth/auth.service');
const log = require('../../shared/logger');

async function createDelivery({ username, itemTitle, itemCategory, command, giveCoins, priceCoins, paymentMethod, source }) {
  const id = genId('del');
  await db.run(
    `INSERT INTO deliveries (id, username, item_title, item_category, command, give_coins, price_coins, payment_method, source, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
    [id, username, itemTitle, itemCategory || '', command || '', giveCoins || 0, priceCoins || 0, paymentMethod || '', source || '']
  );
  log.info(`[Deliveries] Creada: ${id} → ${username} (${itemTitle})`);
  return id;
}

async function getPending(username) {
  if (!username) return [];
  return db.query(
    `SELECT id, item_title, item_category, command, give_coins
     FROM deliveries WHERE username = ? COLLATE NOCASE AND status = 'PENDING'
     ORDER BY created_at ASC`,
    [username]
  );
}

async function executeDelivery(deliveryId) {
  if (!deliveryId) return { ok: false, error: 'deliveryId requerido' };

  return db.transaction(async () => {
    const result = await db.run(
      `UPDATE deliveries SET status = 'DELIVERED', delivered_at = datetime('now')
       WHERE id = ? AND status = 'PENDING'`,
      [deliveryId]
    );
    if (result.changes === 0) {
      const existing = await db.get('SELECT status FROM deliveries WHERE id = ?', [deliveryId]);
      if (!existing) {
        log.warn(`[Deliveries] execute: ${deliveryId} no existe`);
        return { ok: false, error: 'not_found' };
      }
      log.warn(`[Deliveries] ⚠️ BLOQUEADO: ${deliveryId} ya procesada (status=${existing.status})`);
      return { ok: false, already: true };
    }

    const d = await db.get('SELECT * FROM deliveries WHERE id = ?', [deliveryId]);
    log.ok(`[Deliveries] ✅ Ejecutando: ${deliveryId} → ${d.username} (${d.item_title})`);
    if (d.give_coins > 0) {
      await db.run('UPDATE users SET wallet = wallet + ? WHERE username = ? COLLATE NOCASE', [d.give_coins, d.username]);
      await db.run(
        `INSERT INTO transactions (id, from_user, to_user, amount, type, note) VALUES (?, 'SYSTEM', ?, ?, 'DELIVERY_COINS', ?)`,
        [genId('tx'), d.username, d.give_coins, `Entrega: ${d.item_title}`]
      );
      await db.run(
        `INSERT INTO messages (id, from_user, to_user, subject, body, ref_id, ref_type) VALUES (?, 'SYSTEM', ?, ?, ?, ?, 'DELIVERY')`,
        [genId('msg'), d.username, `Nodocoins acreditados: ${d.item_title}`, `Se acreditaron ${d.give_coins} NC a tu billetera.`, d.id]
      );
      log.ok(`[Deliveries] 💰 +${d.give_coins} NC acreditados a ${d.username}`);
    }

    return {
      ok: true,
      delivery: {
        id: d.id,
        username: d.username,
        command: d.command || '',
        giveCoins: d.give_coins || 0,
        itemTitle: d.item_title,
      },
    };
  });
}

module.exports = { createDelivery, getPending, executeDelivery };
