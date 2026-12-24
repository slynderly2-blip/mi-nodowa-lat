'use strict';
/** src/modules/payments/payments.routes.js */

const router = require('express').Router();
const svc    = require('./card.service');
const { requireAuth } = require('../auth/auth.middleware');
const log    = require('../../shared/logger');

// GET /api/payments/card/config — configuración pública del pago con tarjeta
router.get('/card/config', async (req, res, next) => {
  try { res.json(await svc.getPublicConfig()); } catch (e) { next(e); }
});

// POST /api/payments/card/create — crea la orden y devuelve la URL del checkout de Hotmart
router.post('/card/create', requireAuth, async (req, res, next) => {
  try {
    res.json(await svc.createCardCheckout(req.user.username, req.body.itemId, req.body.email));
  } catch (e) { next(e); }
});

// GET /api/payments/card/status/:orderId — estado del pago (para polling tras volver del checkout)
router.get('/card/status/:orderId', requireAuth, async (req, res, next) => {
  try {
    res.json(await svc.getPaymentStatus(req.user.username, req.params.orderId));
  } catch (e) { next(e); }
});

// POST /api/payments/hotmart/webhook — webhook 2.0.0 de Hotmart (valida X-HOTMART-HOTTOK)
router.post('/hotmart/webhook', async (req, res) => {
  try {
    const result = await svc.handleHotmartWebhook({
      hottok: req.get('x-hotmart-hottok') || '',
      body: req.body || {},
    });
    res.status(200).json(result);
  } catch (e) {
    if (e.statusCode === 403 || e.statusCode === 401) {
      log.warn(`[PagoTarjeta] Webhook Hotmart rechazado: ${e.message}`);
      return res.status(401).json({ ok: false, error: 'No autorizado' });
    }
    log.error(`[PagoTarjeta] Error procesando webhook Hotmart: ${e.message}`);
    res.status(500).json({ ok: false });
  }
});

module.exports = router;
