'use strict';
const router = require('express').Router();
const multer = require('multer');
const path   = require('path');
const fs     = require('fs');
const svc    = require('./admin.service');
const cardSvc = require('../payments/card.service');
const { requireAuth } = require('../auth/auth.middleware');

function requireAdmin(req, res, next) {
  if (!req.user?.isAdmin || !req.user?.verified) {
    return res.status(403).json({ ok: false, error: 'Solo admins' });
  }
  next();
}

// ── Multer para QR de Binance ─────────────────────────────────────
const qrStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(__dirname, '../../../data/uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `binance_qr${ext}`);  // nombre fijo — siempre sobreescribe el anterior
  }
});
const uploadQR = multer({
  storage: qrStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/\.(jpg|jpeg|png|gif|webp)$/i.test(file.originalname)) cb(null, true);
    else cb(new Error('Solo imágenes'));
  }
});

router.get('/stats',                  requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.getStats()); } catch(e) { next(e); } });
router.get('/orders',                 requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.listOrders(req.query.status || 'PENDING', +req.query.page || 1, +req.query.limit || 20)); } catch(e) { next(e); } });
router.post('/orders/:id/approve',    requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.approveOrder(req.params.id, req.user.username)); } catch(e) { next(e); } });
router.post('/orders/:id/reject',     requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.rejectOrder(req.params.id, req.body.note, req.user.username)); } catch(e) { next(e); } });
router.get('/users',                  requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.listUsers(req.query.search, +req.query.page || 1, +req.query.limit || 30)); } catch(e) { next(e); } });
router.post('/users/:id/wallet',      requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.setWallet(req.params.id, req.body.wallet, req.body.bank)); } catch(e) { next(e); } });
router.get('/items',                  requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.listAllItems(+req.query.page || 1, +req.query.limit || 50)); } catch(e) { next(e); } });
router.post('/items',                 requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.createItem(req.body)); } catch(e) { next(e); } });
router.patch('/items/:id',            requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.updateItem(req.params.id, req.body)); } catch(e) { next(e); } });
router.delete('/items/:id',           requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.deleteItem(req.params.id)); } catch(e) { next(e); } });
router.get('/deliveries',             requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.listDeliveries(req.query.status || 'PENDING', +req.query.page || 1, +req.query.limit || 30)); } catch(e) { next(e); } });
router.get('/config',                 requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.getConfig()); } catch(e) { next(e); } });
router.post('/config',                requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.setConfig(req.body.key, req.body.value)); } catch(e) { next(e); } });

// GET /api/admin/config/payment — público, solo expone datos de pago (QR, Pay ID, billetera)
router.get('/config/payment', async (req, res, next) => {
  try {
    const config = (await svc.getConfig()).config;
    const cardSettings = await cardSvc.getSettings();
    res.json({
      ok: true,
      binance_pay_id: config.binance_pay_id || '',
      binance_wallet: config.binance_wallet || 'USDT',
      binance_qr_url: config.binance_qr_url || '',
      card_enabled: cardSettings.enabled,
      card_configured: cardSettings.configured,
      card_available: cardSettings.available,
      card_fee_usd: cardSettings.feeUsd,
      card_provider: 'hotmart',
      hotmart_webhook_url: cardSvc.webhookUrl(),
    });
  } catch(e) { next(e); }
});

// POST /api/admin/users/:id/impersonate — admin entra a la cuenta de un jugador
router.post('/users/:id/impersonate', requireAuth, requireAdmin, async (req, res, next) => {
  try { res.json(await svc.impersonateUser(req.params.id, req.user.username)); } catch(e) { next(e); }
});

// POST /api/admin/config/upload-qr  — sube QR de Binance Pay
router.post('/config/upload-qr', requireAuth, requireAdmin, uploadQR.single('qr'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: 'No se recibió ningún archivo' });
    const url = `/data/uploads/${req.file.filename}`;
    await svc.setConfig('binance_qr_url', url);
    res.json({ ok: true, url });
  } catch (e) { next(e); }
});

// ── Zona de reclamos ──────────────────────────────────────────────
router.get('/issues',                      requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.listIssues(req.query.status || 'pending', +req.query.page || 1, +req.query.limit || 30)); } catch(e) { next(e); } });
router.post('/issues/:id/requeue',         requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.requeueIssue(req.params.id, req.user.username)); } catch(e) { next(e); } });
router.post('/issues/:id/refund',          requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.refundIssue(req.params.id, req.body.amount, req.user.username)); } catch(e) { next(e); } });
router.post('/issues/:id/ignore',          requireAuth, requireAdmin, async (req, res, next) => { try { res.json(await svc.ignoreIssue(req.params.id, req.body.note, req.user.username)); } catch(e) { next(e); } });

module.exports = router;
