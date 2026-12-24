'use strict';
/**
 * src/server.js
 * Entry point — Nodowa Tienda
 * v4.3.0 - Sistema anti-duplicación de entregas
 */

const path    = require('path');
const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');

const cfg              = require('./config');
const db = require('./config/database');
const { initDB } = db;
const { errorHandler } = require('./shared/errors');
const log              = require('./shared/logger');

// ── Rutas ──────────────────────────────────────────────────────────────────
const authRoutes      = require('./modules/auth/auth.routes');
const storeRoutes     = require('./modules/store/store.routes');
const walletRoutes    = require('./modules/wallet/wallet.routes');
const ordersRoutes    = require('./modules/orders/orders.routes');
const usersRoutes     = require('./modules/users/users.routes');
const adminRoutes     = require('./modules/admin/admin.routes');
const delivRoutes     = require('./modules/deliveries/deliveries.routes');
const addonRoutes     = require('./modules/addon/addon.routes');
const paymentsRoutes  = require('./modules/payments/payments.routes');

// ── Auto-seed ──────────────────────────────────────────────────────────────
const { syncStoreCatalog } = require('./data/syncStoreCatalog');

async function autoSeed() {
  const result = await syncStoreCatalog();
  if (result.changed) log.ok(`[Seed] Catálogo Bedrock cargado: ${result.count} productos.`);
}

async function start() {
  // 1. Inicializar DB
  await initDB();

  // 2. Resetear deliveries atascadas en DELIVERING (por si el servidor se reinició a mitad)
  const stuck = await db.run(
    `UPDATE deliveries SET status = 'PENDING' WHERE status = 'DELIVERING'`
  );
  if (stuck.changes > 0) {
    log.warn(`[Startup] Reseteadas ${stuck.changes} entregas atascadas en DELIVERING → PENDING`);
  }

  // 3. Auto-seed si la tienda está vacía
  await autoSeed();

  const app = express();

  // 3. Middlewares globales
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: cfg.cors.origin }));
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // 4. Logger de requests
  app.use((req, _res, next) => {
    const start = Date.now();
    _res.on('finish', () => log.req(req.method, req.path, _res.statusCode, Date.now() - start));
    next();
  });

  // 5. Archivos estáticos (frontend)
  app.use(express.static(path.join(__dirname, '../public')));

  // Deep link: abre Minecraft Bedrock con el servidor Nodowa preparado.
  app.get('/unirse', (_req, res) => {
    res.redirect(302, 'minecraft://?addExternalServer=Nodowa%7Cmi.nodowa.lat%3A19132');
  });
  
  // 5b. Servir archivos subidos (avatares, etc.)
  app.use('/data/uploads', express.static(path.join(__dirname, '../data/uploads')));

  // 6. API routes
  app.use('/api/auth',       authRoutes);
  app.use('/api/store',      storeRoutes);
  app.use('/api/wallet',     walletRoutes);
  app.use('/api/orders',     ordersRoutes);
  app.use('/api/users',      usersRoutes);
  app.use('/api/admin',      adminRoutes);
  app.use('/api/deliveries', delivRoutes);
  app.use('/api/addon',      addonRoutes);
  app.use('/api/payments',   paymentsRoutes);

  // 7. SPA fallback
  app.get('*', (_req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
  });

  // 8. Error handler
  app.use(errorHandler);

  // 9. Arrancar
  app.listen(cfg.port, () => {
    log.ok(`Nodowa Tienda corriendo en http://localhost:${cfg.port}`);
    log.info(`Entorno: ${cfg.nodeEnv}`);
  });
}

start().catch(err => {
  console.error('Error fatal al iniciar:', err);
  process.exit(1);
});
