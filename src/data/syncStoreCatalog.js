'use strict';

const db = require('../config/database');
const catalog = require('./storeCatalog');

const CATALOG_VERSION = 'bedrock-packs-400-v2';

async function syncStoreCatalog() {
  const current = await db.get("SELECT value FROM config WHERE key = 'store_catalog_version'");
  if (current?.value === CATALOG_VERSION) return { changed: false, count: catalog.length };

  const ids = new Set();
  for (const item of catalog) {
    if (ids.has(item.id)) throw new Error(`Duplicate store catalog id: ${item.id}`);
    ids.add(item.id);
  }

  await db.transaction(async () => {
    for (const item of catalog) {
      await db.run(
        `INSERT INTO store_items
          (id, name, category, price_coins, price_usdt, description, icon_type, command, give_coins, badge, enabled, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          category = EXCLUDED.category,
          price_coins = EXCLUDED.price_coins,
          price_usdt = EXCLUDED.price_usdt,
          description = EXCLUDED.description,
          icon_type = EXCLUDED.icon_type,
          command = EXCLUDED.command,
          give_coins = EXCLUDED.give_coins,
          badge = EXCLUDED.badge,
          enabled = 1,
          sort_order = EXCLUDED.sort_order`,
        [item.id, item.name, item.category, item.price_coins, item.price_usdt,
          item.description, item.icon_type, item.command, item.give_coins,
          item.badge, item.sort_order]
      );
    }

    // Hide obsolete/non-Bedrock commands and stale generated items. Historical orders remain intact.
    const managedIds = catalog.map((item) => item.id);
    const placeholders = managedIds.map(() => '?').join(', ');
    await db.run(`UPDATE store_items SET enabled = 0
      WHERE (id IN ('coins-5000', 'coins-15000')
         OR id LIKE 'rango-%' OR id LIKE 'kit-%' OR id LIKE 'pase-%'
         OR id LIKE 'tool-%' OR id LIKE 'weapon-%' OR id LIKE 'armor-%'
         OR id LIKE 'mat-%' OR id LIKE 'food-%' OR id LIKE 'item-%'
         OR id LIKE 'survival-%' OR id LIKE 'potion-%' OR id LIKE 'book-%'
         OR id LIKE 'utility-%' OR id LIKE 'vanilla-%')
         AND id NOT IN (${placeholders})`, managedIds);
    await db.run(
      `INSERT INTO config (key, value, updated_at)
       VALUES ('store_catalog_version', ?, CURRENT_TIMESTAMP)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
      [CATALOG_VERSION]
    );
  });

  return { changed: true, count: catalog.length };
}

module.exports = { CATALOG_VERSION, syncStoreCatalog };
