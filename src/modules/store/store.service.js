'use strict';
const db      = require('../../config/database');
const manager = require('../deliveries/deliveries.manager');
const { genId } = require('../auth/auth.service');
const { BadRequest, NotFound } = require('../../shared/errors');
const log = require('../../shared/logger');

async function listItems(category, search, page = 1, limit = 24) {
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const safeLimit = Number.isInteger(limit) ? Math.min(48, Math.max(1, limit)) : 24;
  const searchTerm = typeof search === 'string' ? search.trim().slice(0, 80) : '';
  const cat = typeof category === 'string' ? category.trim() : '';
  let sql = `SELECT si.*
    FROM store_items si
    LEFT JOIN (
      SELECT item_title, COUNT(*) AS sales_30d
      FROM deliveries
      WHERE status = 'DELIVERED' AND created_at >= CURRENT_TIMESTAMP - INTERVAL '30 days'
      GROUP BY item_title
    ) popularity ON popularity.item_title = si.name
    WHERE si.enabled = 1`;
  const p = [];
  if (cat) { sql += ' AND si.category = ?'; p.push(cat); }
  if (searchTerm) {
    sql += ' AND (si.name LIKE ? OR si.description LIKE ?)';
    p.push(`%${searchTerm}%`, `%${searchTerm}%`);
  }

  const relevance = searchTerm
    ? `CASE WHEN LOWER(si.name) = LOWER(?) THEN 0
            WHEN LOWER(si.name) LIKE LOWER(?) THEN 1
            WHEN LOWER(si.name) LIKE LOWER(?) THEN 2 ELSE 3 END,`
    : '';
  if (searchTerm) p.push(searchTerm, `${searchTerm}%`, `%${searchTerm}%`);
  if (cat === 'monedas') {
    sql += ` ORDER BY ${relevance}
      COALESCE(NULLIF(si.price_usdt, 0), NULLIF(si.price_coins, 0)) ASC,
      si.sort_order ASC, si.name ASC
      LIMIT ? OFFSET ?`;
  } else {
    sql += ` ORDER BY ${relevance}
      CASE WHEN si.badge = 'Popular' THEN 0 ELSE 1 END ASC,
      COALESCE(popularity.sales_30d, 0) DESC,
      si.sort_order ASC, si.name ASC
      LIMIT ? OFFSET ?`;
  }
  p.push(safeLimit + 1, (safePage - 1) * safeLimit);
  const items = await db.query(sql, p);
  const cats  = await db.query(`SELECT category, COUNT(*) as count FROM store_items WHERE enabled = 1 GROUP BY category ORDER BY count DESC`, []);
  const hasMore = items.length > safeLimit;
  if (hasMore) items.pop();
  return { ok: true, items, categories: cats, page: safePage, limit: safeLimit, hasMore };
}

async function getItem(id) {
  const item = await db.get('SELECT * FROM store_items WHERE id = ? AND enabled = 1', [id]);
  if (!item) throw new NotFound('Artículo no encontrado');
  return { ok: true, item };
}

async function buyWithNC(username, itemId) {
  const user = await db.get('SELECT * FROM users WHERE username = ? COLLATE NOCASE', [username]);
  if (!user) throw new NotFound('Usuario no encontrado');

  const item = await db.get('SELECT * FROM store_items WHERE id = ? AND enabled = 1', [itemId]);
  if (!item) throw new NotFound('Artículo no encontrado');
  if (!item.price_coins || item.price_coins <= 0) throw new BadRequest('No se puede comprar con NC');
  if (user.wallet < item.price_coins) throw new BadRequest(`Saldo insuficiente. Tienes ${user.wallet} NC.`);

  let deliveryId;
  await db.transaction(async () => {
    await db.run('UPDATE users SET wallet = wallet - ? WHERE id = ?', [item.price_coins, user.id]);

    deliveryId = await manager.createDelivery({
      username:      user.username,
      itemTitle:     item.name,
      itemCategory:  item.category,
      command:       item.command || '',
      giveCoins:     0,
      priceCoins:    item.price_coins,
      paymentMethod: 'NC',
      source:        'STORE_NC',
    });

    if (item.give_coins > 0) {
      await db.run('UPDATE users SET wallet = wallet + ? WHERE id = ?', [item.give_coins, user.id]);
      await db.run(`INSERT INTO transactions (id, from_user, to_user, amount, type, note) VALUES (?, 'SYSTEM', ?, ?, 'COINS_PURCHASE', ?)`,
        [genId('tx'), username, item.give_coins, `Recarga: ${item.name}`]);
    }

    await db.run(`INSERT INTO transactions (id, from_user, to_user, amount, type, note) VALUES (?, ?, 'STORE', ?, 'PURCHASE', ?)`,
      [genId('tx'), username, item.price_coins, `Compra: ${item.name}`]);

    await db.run(`INSERT INTO messages (id, from_user, to_user, subject, body, ref_id, ref_type) VALUES (?, 'SYSTEM', ?, ?, ?, ?, 'DELIVERY')`,
      [genId('msg'), username, `Compra: ${item.name}`, `Tu compra fue procesada.`, deliveryId]);
  });

  log.ok(`[Store] ${username} compró ${item.name}`);
  return { ok: true, deliveryId, itemTitle: item.name };
}

async function submitOrder(username, itemId, txid, receiptImage) {
  const user = await db.get('SELECT * FROM users WHERE username = ? COLLATE NOCASE', [username]);
  if (!user) throw new NotFound('Usuario no encontrado');
  const item = await db.get('SELECT * FROM store_items WHERE id = ? AND enabled = 1', [itemId]);
  if (!item) throw new NotFound('Artículo no encontrado');
  if (!item.price_usdt || item.price_usdt <= 0) throw new BadRequest('No se puede comprar con USDT');

  const orderId = genId('ord');
  await db.transaction(async () => {
    await db.run(`INSERT INTO orders (id, user_id, username, item_id, item_title, price_usdt, give_coins, command, txid, receipt_image, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [orderId, user.id, user.username, item.id, item.name, item.price_usdt, item.give_coins || 0, item.command || '', txid || '', receiptImage || '']);
    await db.run(`INSERT INTO messages (id, from_user, to_user, subject, body, ref_id, ref_type) VALUES (?, 'SYSTEM', ?, ?, ?, ?, 'ORDER')`,
      [genId('msg'), username, `Pedido recibido: ${item.name}`, `Tu pedido está en revisión.`, orderId]);
  });

  log.ok(`[Store] Orden USDT: ${username} → ${item.name}`);
  return { ok: true, orderId, status: 'PENDING' };
}

module.exports = { listItems, getItem, buyWithNC, submitOrder };
