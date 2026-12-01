'use strict';
/** src/modules/addon/addon.routes.js */

const router = require('express').Router();
const svc    = require('./addon.service');
const { addonLimiter } = require('../../shared/rateLimit');

// GET /api/addon/get-balance?player=<name>
router.get('/get-balance', addonLimiter, async (req, res, next) => {
  try {
    res.json(await svc.getBalance(req.query.player));
  } catch (e) { next(e); }
});

// GET /api/addon/pending-deliveries?player=<name>
router.get('/pending-deliveries', addonLimiter, async (req, res, next) => {
  try {
    res.json(await svc.getPendingDeliveries(req.query.player));
  } catch (e) { next(e); }
});

// POST /api/addon/execute-delivery  ← nuevo endpoint principal
router.post('/execute-delivery', addonLimiter, async (req, res, next) => {
  try {
    res.json(await svc.executeDelivery(req.body.deliveryId));
  } catch (e) { next(e); }
});

// POST /api/addon/claim-delivery  (legacy no-op)
router.post('/claim-delivery', addonLimiter, async (req, res, next) => {
  try {
    res.json(await svc.claimDelivery(req.body.deliveryId));
  } catch (e) { next(e); }
});

// POST /api/addon/ack-delivery  (legacy no-op)
router.post('/ack-delivery', addonLimiter, async (req, res, next) => {
  try {
    res.json(await svc.ackDelivery(req.body.deliveryId));
  } catch (e) { next(e); }
});

module.exports = router;
