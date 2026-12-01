'use strict';

const db = require('../src/config/database');
const { syncStoreCatalog } = require('../src/data/syncStoreCatalog');

async function seed() {
  await db.initDB();
  try {
    const result = await syncStoreCatalog();
    console.log(result.changed
      ? `[Seed] Catálogo sincronizado: ${result.count} productos.`
      : `[Seed] Catálogo ${result.count} productos; ya estaba actualizado.`);
  } finally {
    await db.closeDB();
  }
}

seed().catch((error) => {
  console.error('[Seed] Error:', error.message);
  process.exitCode = 1;
});
