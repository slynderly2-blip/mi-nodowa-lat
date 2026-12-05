'use strict';
/** src/modules/wallet/wallet.routes.js */

const router = require('express').Router();
const svc    = require('./wallet.service');
const { requireAuth, requireVerified } = require('../auth/auth.middleware');
const { addonLimiter } = require('../../shared/rateLimit');

// GET /api/wallet/balance
router.get('/balance', requireAuth, async (req, res, next) => {
  try { res.json(await svc.getBalance(req.user.username)); } catch (e) { next(e); }
});

// GET /api/wallet/transactions
router.get('/transactions', requireAuth, async (req, res, next) => {
  try {
    const page  = parseInt(req.query.page  || '1', 10);
    const limit = Math.min(parseInt(req.query.limit || '20', 10), 100);
    res.json(await svc.getTransactions(req.user.username, page, limit));
  } catch (e) { next(e); }
});

// POST /api/wallet/deposit-bank
router.post('/deposit-bank', requireAuth, async (req, res, next) => {
  try { res.json(await svc.depositBank(req.user.username, req.body.amount)); } catch (e) { next(e); }
});

// POST /api/wallet/withdraw-bank
router.post('/withdraw-bank', requireAuth, async (req, res, next) => {
  try { res.json(await svc.withdrawBank(req.user.username, req.body.amount)); } catch (e) { next(e); }
});

// POST /api/wallet/transfer — usado por el addon (servidor de confianza)
router.post('/transfer', addonLimiter, async (req, res, next) => {
  try {
    const { fromUser, from, toUser, to, amount } = req.body;
    res.json(await svc.transfer(fromUser || from, toUser || to, amount));
  } catch (e) { next(e); }
});

// POST /api/wallet/transfer-web — transferencia desde la web (requiere sesión verificada)
router.post('/transfer-web', requireAuth, requireVerified, async (req, res, next) => {
  try {
    const { toUser, amount } = req.body;
    res.json(await svc.transfer(req.user.username, toUser, amount));
  } catch (e) { next(e); }
});

module.exports = router;
