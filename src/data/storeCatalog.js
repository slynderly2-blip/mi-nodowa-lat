'use strict';

/**
 * Default Bedrock catalog. Keep every delivery to one verified Bedrock command.
 * NC are priced near 1,000 NC per USDT; larger NC packs include a modest bonus.
 */
const catalog = [];
let sortOrder = 1;

function add({ id, name, category, coins, usdt, description, icon = 'gem', command = '', giveCoins = 0, badge = '' }) {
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
    sort_order: sortOrder++,
  });
}

function product(id, name, category, coins, description, command, icon = 'gem', usdt = coins >= 500 ? coins / 1000 : 0) {
  add({ id, name, category, coins, usdt: Number(usdt.toFixed(2)), description, command, icon });
}

function stack(id, name, itemId, amount, coins, category = 'materiales', usdt = coins / 1000) {
  product(id, name, category, coins, `Minecraft Bedrock · ${amount} unidades.`, `give {player} minecraft:${itemId} ${amount}`, 'gem', usdt);
}

// Paquetes de monedas: $1 de entrada y bonos escalonados, sin saltos agresivos.
add({ id: 'coins-1000', name: '1,000 Nodocoins', category: 'monedas', coins: 0, usdt: 1.00, giveCoins: 1000, icon: 'coin', description: 'Paquete de entrada. 1,000 NC por 1 USDT.' });
add({ id: 'coins-2100', name: '2,100 Nodocoins', category: 'monedas', coins: 0, usdt: 2.00, giveCoins: 2100, icon: 'coin', description: 'Incluye 100 NC extra.' });
add({ id: 'coins-5500', name: '5,500 Nodocoins', category: 'monedas', coins: 0, usdt: 5.00, giveCoins: 5500, icon: 'coin', description: 'Incluye 500 NC extra.' });
add({ id: 'coins-11500', name: '11,500 Nodocoins', category: 'monedas', coins: 0, usdt: 10.00, giveCoins: 11500, icon: 'coin', description: 'Incluye 1,500 NC extra.' });
add({ id: 'coins-24000', name: '24,000 Nodocoins', category: 'monedas', coins: 0, usdt: 20.00, giveCoins: 24000, icon: 'coin', description: 'Incluye 4,000 NC extra.' });

// Rangos y kits ya existentes; se conservan y se ajustan al tipo de cambio justo.
add({ id: 'rango-vip', name: 'Rango VIP', category: 'rangos', coins: 2000, usdt: 2.00, description: 'Rango VIP del servidor. Requiere LuckPerms activo.', icon: 'star', command: 'lp user {player} parent set vip', badge: 'Popular' });
add({ id: 'rango-elite', name: 'Rango Elite', category: 'rangos', coins: 4000, usdt: 4.00, description: 'Rango Elite del servidor. Requiere LuckPerms activo.', icon: 'trophy', command: 'lp user {player} parent set elite' });
add({ id: 'rango-legend', name: 'Rango Legend', category: 'rangos', coins: 8000, usdt: 8.00, description: 'Rango Legend del servidor. Requiere LuckPerms activo.', icon: 'rank', command: 'lp user {player} parent set legend', badge: 'Rango alto' });
add({ id: 'kit-starter', name: 'Kit Starter', category: 'kits', coins: 400, usdt: 0.40, description: 'Kit inicial del servidor. Requiere el comando /kit.', icon: 'sword', command: 'kit starter {player}' });
add({ id: 'kit-warrior', name: 'Kit Warrior', category: 'kits', coins: 1200, usdt: 1.20, description: 'Kit de combate del servidor. Requiere el comando /kit.', icon: 'sword', command: 'kit warrior {player}' });
add({ id: 'kit-builder', name: 'Kit Constructor', category: 'kits', coins: 600, usdt: 0.60, description: 'Kit de construcción del servidor. Requiere el comando /kit.', icon: 'pick', command: 'kit builder {player}' });
add({ id: 'pase-fly', name: 'Pase de Vuelo (30 días)', category: 'pases', coins: 1500, usdt: 1.50, description: 'Activa /fly por 30 días. Requiere LuckPerms y Essentials.', icon: 'fly', command: 'lp user {player} permission set essentials.fly true 30d' });
add({ id: 'pase-homes', name: '+5 Homes permanente', category: 'pases', coins: 1000, usdt: 1.00, description: 'Añade 5 espacios de hogar. Requiere LuckPerms y Essentials.', icon: 'house', command: 'lp user {player} permission set essentials.sethome.multiple.amount.+5 true' });

// Herramientas y armas vanilla Bedrock.
stack('tool-stone-pickaxe', 'Pico de piedra', 'stone_pickaxe', 1, 120, 'herramientas');
stack('tool-iron-pickaxe', 'Pico de hierro', 'iron_pickaxe', 1, 400, 'herramientas');
stack('tool-diamond-pickaxe', 'Pico de diamante', 'diamond_pickaxe', 1, 1500, 'herramientas');
stack('tool-iron-axe', 'Hacha de hierro', 'iron_axe', 1, 350, 'herramientas');
stack('tool-diamond-axe', 'Hacha de diamante', 'diamond_axe', 1, 1250, 'herramientas');
stack('weapon-iron-sword', 'Espada de hierro', 'iron_sword', 1, 300, 'combate');
stack('weapon-diamond-sword', 'Espada de diamante', 'diamond_sword', 1, 1250, 'combate');
stack('weapon-bow', 'Arco', 'bow', 1, 300, 'combate');
stack('weapon-crossbow', 'Ballesta', 'crossbow', 1, 450, 'combate');
stack('weapon-shield', 'Escudo', 'shield', 1, 350, 'combate');
stack('weapon-trident', 'Tridente', 'trident', 1, 1800, 'combate');
stack('weapon-mace', 'Maza', 'mace', 1, 2200, 'combate');
stack('weapon-arrows', 'Flechas ×32', 'arrow', 32, 160, 'combate');

// Armadura: se vende por pieza para que cada compra sea alcanzable.
stack('armor-iron-helmet', 'Casco de hierro', 'iron_helmet', 1, 250, 'armaduras');
stack('armor-iron-chestplate', 'Pechera de hierro', 'iron_chestplate', 1, 450, 'armaduras');
stack('armor-iron-leggings', 'Pantalones de hierro', 'iron_leggings', 1, 400, 'armaduras');
stack('armor-iron-boots', 'Botas de hierro', 'iron_boots', 1, 220, 'armaduras');
stack('armor-diamond-helmet', 'Casco de diamante', 'diamond_helmet', 1, 800, 'armaduras');
stack('armor-diamond-chestplate', 'Pechera de diamante', 'diamond_chestplate', 1, 1500, 'armaduras');
stack('armor-diamond-leggings', 'Pantalones de diamante', 'diamond_leggings', 1, 1250, 'armaduras');
stack('armor-diamond-boots', 'Botas de diamante', 'diamond_boots', 1, 700, 'armaduras');
stack('item-elytra', 'Élitros', 'elytra', 1, 2200, 'movilidad');

// Bloques, minerales y materiales en cantidades moderadas.
stack('mat-iron-ingot-16', 'Lingotes de hierro ×16', 'iron_ingot', 16, 220);
stack('mat-gold-ingot-16', 'Lingotes de oro ×16', 'gold_ingot', 16, 260);
stack('mat-diamond-4', 'Diamantes ×4', 'diamond', 4, 500);
stack('mat-emerald-16', 'Esmeraldas ×16', 'emerald', 16, 450);
stack('mat-lapis-32', 'Lapislázuli ×32', 'lapis_lazuli', 32, 160);
stack('mat-redstone-32', 'Polvo de redstone ×32', 'redstone', 32, 140);
stack('mat-amethyst-16', 'Fragmentos de amatista ×16', 'amethyst_shard', 16, 220);
stack('mat-obsidian-8', 'Obsidiana ×8', 'obsidian', 8, 180);
stack('mat-glass-32', 'Cristal ×32', 'glass', 32, 100);
stack('mat-oak-logs-32', 'Troncos de roble ×32', 'oak_log', 32, 100);
stack('mat-cobblestone-64', 'Roca ×64', 'cobblestone', 64, 60);
stack('mat-tnt-4', 'TNT ×4', 'tnt', 4, 220);
stack('mat-experience-bottle-16', 'Botellas de experiencia ×16', 'experience_bottle', 16, 240);
stack('mat-lantern-8', 'Faroles ×8', 'lantern', 8, 120, 'decoracion');
stack('mat-glowstone-16', 'Piedra luminosa ×16', 'glowstone', 16, 120, 'decoracion');
stack('mat-sea-lantern-8', 'Linternas marinas ×8', 'sea_lantern', 8, 160, 'decoracion');

// Comida y supervivencia.
stack('food-cooked-beef-16', 'Filete cocido ×16', 'cooked_beef', 16, 120, 'comida');
stack('food-golden-carrot-16', 'Zanahorias doradas ×16', 'golden_carrot', 16, 220, 'comida');
stack('food-golden-apple-2', 'Manzanas doradas ×2', 'golden_apple', 2, 300, 'comida');
stack('food-enchanted-apple-1', 'Manzana dorada encantada', 'enchanted_golden_apple', 1, 1800, 'comida');
stack('food-bread-32', 'Pan ×32', 'bread', 32, 100, 'comida');
stack('food-baked-potato-32', 'Papas horneadas ×32', 'baked_potato', 32, 100, 'comida');
stack('item-totems', 'Tótems de inmortalidad ×5', 'totem_of_undying', 5, 1200, 'supervivencia');
stack('survival-ender-pearl-8', 'Perlas de Ender ×8', 'ender_pearl', 8, 220, 'supervivencia');
stack('survival-firework-16', 'Cohetes ×16', 'firework_rocket', 16, 160, 'movilidad');
stack('survival-ender-chest-1', 'Cofre de Ender', 'ender_chest', 1, 450, 'supervivencia');
stack('item-beacons', 'Faros ×3', 'beacon', 3, 3000, 'decoracion');

// Pociones Bedrock normales: el último número es el data value documentado.
const potions = [
  ['potion-night-vision', 'Poción de visión nocturna', 5, 180],
  ['potion-night-vision-long', 'Visión nocturna (larga)', 6, 220],
  ['potion-invisibility', 'Poción de invisibilidad', 7, 220],
  ['potion-invisibility-long', 'Invisibilidad (larga)', 8, 260],
  ['potion-leaping', 'Poción de salto', 9, 180],
  ['potion-leaping-long', 'Salto (largo)', 10, 220],
  ['potion-fire-resistance', 'Poción de resistencia al fuego', 12, 220],
  ['potion-fire-resistance-long', 'Resistencia al fuego (larga)', 13, 260],
  ['potion-swiftness', 'Poción de rapidez', 14, 180],
  ['potion-swiftness-long', 'Rapidez (larga)', 15, 220],
  ['potion-swiftness-strong', 'Rapidez II', 16, 260],
  ['potion-slowness', 'Poción de lentitud', 17, 150],
  ['potion-water-breathing', 'Poción de respiración acuática', 19, 200],
  ['potion-water-breathing-long', 'Respiración acuática (larga)', 20, 240],
  ['potion-healing', 'Poción de curación', 21, 180],
  ['potion-healing-strong', 'Curación II', 22, 240],
  ['potion-harming', 'Poción de daño', 23, 180],
  ['potion-poison', 'Poción de veneno', 25, 180],
  ['potion-poison-long', 'Veneno (largo)', 26, 220],
  ['potion-poison-strong', 'Veneno II', 27, 240],
  ['potion-regeneration', 'Poción de regeneración', 28, 220],
  ['potion-regeneration-long', 'Regeneración (larga)', 29, 260],
  ['potion-strength', 'Poción de fuerza', 31, 200],
  ['potion-strength-long', 'Fuerza (larga)', 32, 240],
  ['potion-strength-strong', 'Fuerza II', 33, 280],
  ['potion-weakness', 'Poción de debilidad', 34, 150],
  ['potion-turtle-master', 'Poción del maestro tortuga', 37, 240],
  ['potion-slow-falling', 'Poción de caída lenta', 40, 200],
];
for (const [id, name, dataValue, coins] of potions) {
  product(id, name, 'pociones', coins, 'Poción normal de Bedrock. Se entrega con /give y su data value.', `give {player} minecraft:potion 1 ${dataValue}`, 'magic');
}

// Libros utilizables para craftear/encantar en yunque; no falsos libros encantados.
stack('book-plain-4', 'Libros ×4', 'book', 4, 120, 'libros');
stack('book-writable-2', 'Libros y plumas ×2', 'writable_book', 2, 100, 'libros');
stack('book-enchanting-table', 'Mesa de encantamientos', 'enchanting_table', 1, 900, 'libros');
stack('book-anvil', 'Yunque', 'anvil', 1, 750, 'libros');

// Miscelánea útil y decoración.
stack('utility-bucket-water', 'Cubo con agua', 'water_bucket', 1, 100, 'utilidad');
stack('utility-compass', 'Brújula', 'compass', 1, 120, 'utilidad');
stack('utility-clock', 'Reloj', 'clock', 1, 120, 'utilidad');
stack('utility-spyglass', 'Catalejo', 'spyglass', 1, 180, 'utilidad');
stack('utility-saddle', 'Montura', 'saddle', 1, 300, 'utilidad');
stack('utility-name-tag-2', 'Etiquetas ×2', 'name_tag', 2, 200, 'utilidad');
stack('utility-honey-bottle-4', 'Botellas de miel ×4', 'honey_bottle', 4, 140, 'comida');
stack('utility-shulker-box', 'Caja de shulker', 'shulker_box', 1, 900, 'utilidad');

module.exports = catalog;
