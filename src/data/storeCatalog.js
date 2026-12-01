'use strict';

/** Nodowa Bedrock catalog: vanilla /give items plus commands present in the supplied packs. */
const catalog = [];
let sortOrder = 1;

function add({ id, name, category, coins, usdt, description, icon = 'gem', command = '', giveCoins = 0, badge = '', sort }) {
  catalog.push({
    id,
    name,
    category,
    price_coins: coins,
    price_usdt: usdt,
    description,
    icon_type: icon,
    command,
    give_coins: giveCoins,
    badge,
    sort_order: sort ?? sortOrder++,
  });
}

// Recargas mantienen el tipo de cambio usado en la tienda: 1 USDT = 1,000 NC.
add({ id: 'coins-1000', name: '1,000 Nodocoins', category: 'monedas', coins: 0, usdt: 1.00, giveCoins: 1000, icon: 'coin', description: 'Paquete de entrada: 1,000 NC por 1 USDT.', badge: 'Popular' });
add({ id: 'coins-2100', name: '2,100 Nodocoins', category: 'monedas', coins: 0, usdt: 2.00, giveCoins: 2100, icon: 'coin', description: 'Incluye 100 NC extra.' });
add({ id: 'coins-5500', name: '5,500 Nodocoins', category: 'monedas', coins: 0, usdt: 5.00, giveCoins: 5500, icon: 'coin', description: 'Incluye 500 NC extra.' });
add({ id: 'coins-11500', name: '11,500 Nodocoins', category: 'monedas', coins: 0, usdt: 10.00, giveCoins: 11500, icon: 'coin', description: 'Incluye 1,500 NC extra.' });
add({ id: 'coins-24000', name: '24,000 Nodocoins', category: 'monedas', coins: 0, usdt: 20.00, giveCoins: 24000, icon: 'coin', description: 'Incluye 4,000 NC extra.' });

// Nodowa Ranks Addon: los rangos sí existen en el paquete y se asignan con su comando.
const ranks = [
  ['vip', 'VIP', 2000, 2.00, 'Retorno tras morir, linterna ocular e imán de ítems.'],
  ['vipplus', 'VIP+', 3500, 3.50, 'Botas de salto y ración nutricional instantánea.'],
  ['mvp', 'MVP', 5000, 5.00, 'Propulsión explosiva, caja de sonidos y auras.'],
  ['mvpplus', 'MVP+', 7000, 7.00, 'Modo fantasma y brújula de última muerte.'],
  ['elite', 'Élite', 10000, 10.00, 'Modo Thor y auras místicas.'],
  ['supreme', 'Supreme', 15000, 15.00, 'Rango superior con kit diario y todos los poderes.'],
];
for (const [rankId, label, coins, usdt, description] of ranks) {
  add({
    id: `rank-${rankId}`,
    name: `Rango ${label}`,
    category: 'rangos',
    coins,
    usdt,
    description: `Nodowa Ranks · ${description}`,
    icon: 'star',
    command: `rank:rankadd {player} ${rankId}`,
    badge: rankId === 'vip' ? 'Popular' : '',
  });
}

// Protection Rocks pack: eight registered custom block identifiers.
for (const [size, coins] of [[4, 150], [8, 250], [16, 400], [32, 700], [64, 1200], [128, 2000], [256, 3500], [512, 5500]]) {
  add({
    id: `protection-rock-${size}`,
    name: `Piedra de protección ${size}×${size}`,
    category: 'protecciones',
    coins,
    usdt: Math.max(0.10, Math.round((coins / 1000) * 100) / 100),
    description: `Bloque personalizado del addon Piedras de Protección. Cubre ${size}×${size}.`,
    icon: 'shield',
    command: `give {player} protection_rocks:protection_${size} 1`,
    badge: size === 16 ? 'Popular' : '',
  });
}

// 381 vanilla items de Bedrock 1.21.60, verificados contra el registro de items.
const vanillaItems = require('./bedrockItemsCatalog.json');
for (const item of vanillaItems) {
  const priceCoins = Math.max(100, item.price_coins);
  add({
    id: item.id,
    name: item.name,
    category: item.category,
    coins: priceCoins,
    usdt: Math.max(0.10, Math.round((priceCoins / 1000) * 100) / 100),
    description: item.description,
    icon: item.icon_type,
    command: item.command,
    giveCoins: item.give_coins,
    badge: item.badge,
    sort: item.sort_order,
  });
}

if (catalog.length !== 400) {
  throw new Error(`Expected 400 catalog products, got ${catalog.length}`);
}

module.exports = catalog;
