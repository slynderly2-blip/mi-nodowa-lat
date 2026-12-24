'use strict';
/**
 * Pagos con tarjeta mediante Hotmart (precios en USD).
 * Checkout alojado: se redirige al comprador a la página de pago de Hotmart con
 * xcod=<orderId>; el webhook 2.0.0 de Hotmart confirma el pago (X-HOTMART-HOTTOK)
 * y aquí se aprueba la orden automáticamente.
 *
 * El precio de tarjeta es price_usdt + recargo (CARD_FEE_USD, por defecto 0.99)
 * y debe coincidir con la oferta en USD configurada en Hotmart.
 *
 * Requiere:
 *   HOTMART_HOTTOK=<hottok de la cuenta>
 *   PUBLIC_URL=https://tu-dominio (para construir la URL del webhook)
 */

const crypto = require('crypto');
const cfg    = require('../../config');
const db     = require('../../config/database');
const log    = require('../../shared/logger');
const { BadRequest, NotFound, Forbidden } = require('../../shared/errors');
const adminSvc = require('../admin/admin.service');

function hotmartHottok() {
  return cfg.payments.hotmart.hottok || '';
}

function isConfigured() {
  return Boolean(hotmartHottok());
}

function webhookUrl() {
  return `${cfg.payments.publicUrl}${cfg.payments.hotmart.webhookPath}`;
}

async function getSettings() {
  const rows = await db.query(
    "SELECT key, value FROM config WHERE key IN ('card_fee_usd', 'card_enabled')",
    []
  );
  const map = {};
  for (const row of rows) map[row.key] = row.value;

  const feeFromDb = parseFloat(map.card_fee_usd);
  const feeUsd = Number.isFinite(feeFromDb) && feeFromDb >= 0 ? feeFromDb : cfg.payments.cardFeeUsd;

  const dbEnabled = map.card_enabled === undefined
    ? true
    : !['0', 'false', 'off'].includes(String(map.card_enabled).toLowerCase());

  const enabled    = cfg.payments.cardEnabled && dbEnabled;
  const configured = isConfigured();

  return { feeUsd, enabled, configured, available: enabled && configured };
}

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function amountUsdForItem(item, feeUsd) {
  if (Number(item.price_usdt) > 0) return round2(Number(item.price_usdt) + feeUsd);
  return 0;
}

function normalizeEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!email || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BadRequest('Ingresa un correo válido para el comprobante de pago');
  }
  return email;
}

function generateOrderId() {
  return `ndw${crypto.randomBytes(12).toString('hex')}`;
}

function generatePaymentId() {
  return `pay_${crypto.randomBytes(12).toString('hex')}`;
}

function normalizeHotmartUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  let url;
  try { url = new URL(value); }
  catch { throw new BadRequest('El link de pago de Hotmart no es válido'); }
  if (!/^https?:$/.test(url.protocol)) throw new BadRequest('El link de pago de Hotmart no es válido');
  const host = url.hostname.toLowerCase();
  const allowed = ['hotmart.com', 'hotmart.com.br', 'hotmart.net.br'];
  if (!allowed.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
    throw new BadRequest('El link de pago debe ser de Hotmart (pay.hotmart.com)');
  }
  return url.toString();
}

function buildCheckoutUrl(rawUrl, { orderId, email, user }) {
  const url = new URL(normalizeHotmartUrl(rawUrl));
  url.searchParams.set('xcod', orderId);
  url.searchParams.set('sck', 'nodowa');
  if (email) url.searchParams.set('email', email);
  const name = String(user.display_name || user.username || '').trim();
  if (name) url.searchParams.set('name', name);
  return url.toString();
}

function safeCompare(a, b) {
  const ha = crypto.createHash('sha256').update(String(a || '')).digest();
  const hb = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(ha, hb);
}

async function getPaymentById(paymentId) {
  return db.get('SELECT * FROM card_payments WHERE id = ?', [paymentId]);
}

async function getPaymentByOrderId(orderId) {
  return db.get('SELECT * FROM card_payments WHERE order_id = ?', [orderId]);
}

async function getPaymentByTxId(txId) {
  if (!txId) return null;
  return db.get('SELECT * FROM card_payments WHERE provider_tx_id = ?', [txId]);
}

async function markPaid(payment, { providerTxId, source }) {
  if (!payment) throw new NotFound('Pago no encontrado');
  if (payment.status === 'PAID') return payment;

  const result = await db.run(
    `UPDATE card_payments
     SET status = 'PAID',
         paid_at = CURRENT_TIMESTAMP,
         provider_tx_id = COALESCE(?, provider_tx_id)
     WHERE id = ? AND status = 'PENDING'`,
    [providerTxId || null, payment.id]
  );

  if (result.changes === 0) {
    return (await getPaymentById(payment.id)) || payment;
  }

  if (providerTxId) {
    await db.run('UPDATE orders SET txid = ? WHERE id = ?', [providerTxId, payment.order_id]);
  }

  const order = await db.get('SELECT * FROM orders WHERE id = ?', [payment.order_id]);
  if (order && order.status === 'PENDING') {
    try {
      await adminSvc.approveOrder(payment.order_id, 'CARD_GATEWAY');
      log.ok(`[PagoTarjeta] Pago confirmado ${payment.id} (${source}) → orden ${payment.order_id} aprobada`);
    } catch (err) {
      log.error(`[PagoTarjeta] Pago ${payment.id} marcado PAID pero la orden ${payment.order_id} no se pudo aprobar: ${err.message}`);
    }
  } else if (order && order.status === 'APPROVED') {
    log.info(`[PagoTarjeta] Pago ${payment.id} confirmado; orden ${payment.order_id} ya estaba aprobada`);
  } else {
    log.warn(`[PagoTarjeta] Pago ${payment.id} confirmado pero la orden ${payment.order_id} está en estado ${order?.status || 'desconocido'}`);
  }

  return (await getPaymentById(payment.id)) || payment;
}

async function markCancelled(payment, reason) {
  if (!payment || payment.status !== 'PENDING') return payment;
  const result = await db.run(
    `UPDATE card_payments SET status = 'CANCELLED' WHERE id = ? AND status = 'PENDING'`,
    [payment.id]
  );
  if (result.changes > 0) {
    try {
      await adminSvc.rejectOrder(payment.order_id, reason, 'hotmart');
    } catch (err) {
      log.warn(`[PagoTarjeta] No se pudo rechazar la orden ${payment.order_id}: ${err.message}`);
    }
  }
  return (await getPaymentById(payment.id)) || payment;
}

async function getHotmartPackages(feeUsd) {
  const rows = await db.query(
    `SELECT * FROM store_items
     WHERE enabled = 1
       AND COALESCE(hotmart_url, '') <> ''
       AND give_coins > 0
       AND (command IS NULL OR TRIM(command) = '')
     ORDER BY price_usdt ASC, sort_order ASC, name ASC`,
    []
  );
  return rows.map((item) => ({
    id: item.id,
    name: item.name,
    give_coins: Number(item.give_coins) || 0,
    price_usd: amountUsdForItem(item, feeUsd),
  }));
}

async function getPublicConfig() {
  const settings = await getSettings();
  const packages = settings.configured && settings.enabled
    ? await getHotmartPackages(settings.feeUsd)
    : [];
  return {
    ok: true,
    provider: 'hotmart',
    currency: 'USD',
    enabled: settings.available,
    configured: settings.configured,
    fee_usd: settings.feeUsd,
    packages,
  };
}

async function createCardCheckout(username, itemId, emailRaw) {
  const settings = await getSettings();
  if (!settings.configured) {
    throw new BadRequest('Los pagos con tarjeta aún no están configurados. El administrador debe cargar HOTMART_HOTTOK en el servidor.');
  }
  if (!settings.enabled) {
    throw new Forbidden('Los pagos con tarjeta están deshabilitados');
  }

  const user = await db.get('SELECT * FROM users WHERE username = ? COLLATE NOCASE', [username]);
  if (!user) throw new NotFound('Usuario no encontrado');

  const item = await db.get('SELECT * FROM store_items WHERE id = ? AND enabled = 1', [itemId]);
  if (!item) throw new NotFound('Artículo no encontrado');

  const baseUrl = normalizeHotmartUrl(item.hotmart_url);
  if (!baseUrl) throw new BadRequest('Este artículo no tiene link de pago de Hotmart configurado');

  const amountUsd = amountUsdForItem(item, settings.feeUsd);
  if (!(amountUsd > 0)) throw new BadRequest('Este artículo no se puede pagar con tarjeta');

  const email = normalizeEmail(emailRaw);
  const orderId = generateOrderId();
  const paymentId = generatePaymentId();
  const checkoutUrl = buildCheckoutUrl(baseUrl, { orderId, email, user });

  await db.transaction(async () => {
    await db.run(
      `INSERT INTO orders
        (id, user_id, username, item_id, item_title, price_usdt, amount_bob, payment_method, give_coins, command, txid, receipt_image, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'CARD', ?, ?, '', '', 'PENDING')`,
      [orderId, user.id, user.username, item.id, item.name, item.price_usdt || 0, amountUsd, item.give_coins || 0, item.command || '']
    );
    await db.run(
      `INSERT INTO card_payments
        (id, order_id, user_id, username, item_id, item_title, amount_bob, provider, status, checkout_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'hotmart', 'PENDING', ?)`,
      [paymentId, orderId, user.id, user.username, item.id, item.name, amountUsd, checkoutUrl]
    );
  });

  log.ok(`[PagoTarjeta] Checkout Hotmart creado ${paymentId} para ${username}: ${item.name} US$ ${amountUsd}`);

  return {
    ok: true,
    orderId,
    paymentId,
    amountUsd,
    currency: 'USD',
    checkoutUrl,
  };
}

async function getPaymentStatus(username, orderId) {
  const payment = await getPaymentByOrderId(orderId);
  if (!payment) throw new NotFound('Pago no encontrado');
  if (String(payment.username).toLowerCase() !== String(username).toLowerCase()) {
    throw new Forbidden('No autorizado');
  }

  const order = await db.get('SELECT id, status, item_title, amount_bob, payment_method FROM orders WHERE id = ?', [orderId]);
  return {
    ok: true,
    orderId,
    paymentId: payment.id,
    status: payment.status,
    orderStatus: order?.status || null,
    itemTitle: payment.item_title,
    amountUsd: Number(payment.amount_bob),
    method: 'CARD',
  };
}

async function handleHotmartWebhook({ hottok, body }) {
  if (!isConfigured()) {
    throw new Error('HOTMART_HOTTOK no está configurado en el servidor');
  }
  if (!hottok || !safeCompare(hottok, hotmartHottok())) {
    throw new Forbidden('HOTTOK inválido');
  }

  const event = String(body?.event || '');
  const data = body?.data || {};
  const purchase = data.purchase || {};
  const origin = purchase.origin || {};
  const transaction = purchase.transaction ? String(purchase.transaction) : '';
  const eventId = body?.id ? String(body.id) : '';
  const orderId = String(origin.xcod || origin.sck || origin.src || '').trim();

  if (!orderId) {
    log.warn(`[PagoTarjeta] Webhook Hotmart ${event || '(sin evento)'} sin xcod/sck/src (event=${eventId || '-'}, tx=${transaction || '-'})`);
    return { ok: true, ignored: true, reason: 'missing_order' };
  }

  const payment = await getPaymentByOrderId(orderId);
  if (!payment) {
    log.warn(`[PagoTarjeta] Webhook Hotmart ${event} para orden desconocida ${orderId} (tx=${transaction || '-'})`);
    return { ok: true, ignored: true, reason: 'unknown_order' };
  }

  if (event === 'PURCHASE_APPROVED' || event === 'PURCHASE_COMPLETE') {
    if (payment.status === 'PAID') return { ok: true, alreadyPaid: true, status: 'PAID' };
    if (payment.status !== 'PENDING') {
      log.warn(`[PagoTarjeta] Hotmart ${event} para pago ${payment.id} en estado ${payment.status}`);
      return { ok: true, ignored: true, status: payment.status };
    }

    const offerPrice = purchase.original_offer_price || {};
    const price = purchase.price || {};
    const fullPrice = purchase.full_price || {};
    const paidValue = offerPrice.value ?? price.value ?? fullPrice.value;
    const paidCurrency = offerPrice.currency_value ?? price.currency_value ?? fullPrice.currency_value;
    log.info(`[PagoTarjeta] Hotmart ${event} orden ${orderId} tx=${transaction || '-'} precio=${paidValue ?? '?'} ${paidCurrency || ''} (esperado US$ ${payment.amount_bob})`);

    if (paidCurrency === 'USD' && paidValue !== undefined) {
      const paid = Number(paidValue);
      const expected = Number(payment.amount_bob);
      if (Number.isFinite(paid) && expected > 0 && Math.abs(paid - expected) > 0.05) {
        log.warn(`[PagoTarjeta] Monto Hotmart (US$ ${paid}) distinto al esperado (US$ ${expected}) para ${orderId}; se aprueba porque Hotmart confirmó el pago`);
      }
    }

    const alreadyRecorded = transaction ? await getPaymentByTxId(transaction) : null;
    if (alreadyRecorded && alreadyRecorded.id !== payment.id) {
      log.warn(`[PagoTarjeta] Transacción Hotmart ${transaction} ya asociada a otro pago ${alreadyRecorded.id}`);
    }

    await markPaid(payment, {
      providerTxId: transaction || payment.provider_tx_id || null,
      source: `hotmart_${event.toLowerCase()}`,
    });
    return { ok: true, status: 'PAID' };
  }

  if (event === 'PURCHASE_CANCELED' || event === 'PURCHASE_EXPIRED') {
    if (payment.status === 'PENDING') {
      await markCancelled(payment, 'El pago con Hotmart fue cancelado o expiró.');
      log.warn(`[PagoTarjeta] Pago ${payment.id} cancelado por Hotmart (${event})`);
    }
    return { ok: true, status: payment.status === 'PENDING' ? 'CANCELLED' : payment.status };
  }

  if (['PURCHASE_REFUNDED', 'PURCHASE_CHARGEBACK', 'PURCHASE_PROTEST'].includes(event)) {
    log.error(`[PagoTarjeta] ⚠️ Hotmart ${event} para orden ${orderId} tx=${transaction || '-'} — revisar manualmente (el pedido pudo ser entregado)`);
    return { ok: true, flagged: true, event };
  }

  log.info(`[PagoTarjeta] Evento Hotmart ignorado: ${event || '(vacío)'} (orden ${orderId})`);
  return { ok: true, ignored: true, event };
}

module.exports = {
  getSettings,
  getPublicConfig,
  createCardCheckout,
  getPaymentStatus,
  handleHotmartWebhook,
  amountUsdForItem,
  isConfigured,
  webhookUrl,
  normalizeHotmartUrl,
};
