// FlyPvP v2.0.0 — Minecraft Bedrock PvP practice addon (clean rewrite)
// Modes: lobby + NPC stations, kit duels, ranked, FFA, tournaments, tier tests.
// Saves use dynamic properties (flypvp:db:N chunks); v1 player stats carry over.
import { world, system, ItemStack, EnchantmentType, CustomCommandParamType, CommandPermissionLevel } from '@minecraft/server';
import { ActionFormData, ModalFormData, MessageFormData } from '@minecraft/server-ui';

const BUILD = '2.0.0';
const PREFIX = '§c[FlyPvP]§r ';
const DB_KEY = 'flypvp:db:'; // v1-compatible chunk keys

// ------------------------------------------------------------- kits
// armor: [helmet, chest, legs, boots]; items: [id, count, {enchant:level}]
const DIA = ['minecraft:diamond_helmet', 'minecraft:diamond_chestplate', 'minecraft:diamond_leggings', 'minecraft:diamond_boots'];
const NETH = ['minecraft:netherite_helmet', 'minecraft:netherite_chestplate', 'minecraft:netherite_leggings', 'minecraft:netherite_boots'];
const IRON = ['minecraft:iron_helmet', 'minecraft:iron_chestplate', 'minecraft:iron_leggings', 'minecraft:iron_boots'];
const P = (prot, unb = 2) => ({ protection: prot, unbreaking: unb });

const KITS = {
  'Sword': {
    icon: 'textures/ui/flypvp/sword', desc: 'Diamond sword PvP — pure duels, combos and spacing.',
    armor: DIA, armorEnch: P(2), offhand: 'minecraft:shield',
    items: [
      ['minecraft:diamond_sword', 1, { sharpness: 3 }],
      ['minecraft:bow', 1, { power: 3, infinity: 1 }],
      ['minecraft:arrow', 8], ['minecraft:golden_apple', 12],
      ['minecraft:ender_pearl', 3], ['minecraft:cooked_beef', 16], ['minecraft:fishing_rod', 1],
    ],
  },
  'Axe': {
    icon: 'textures/ui/flypvp/axe', desc: 'Diamond axe PvP — shield breaks and burst damage.',
    armor: DIA, armorEnch: P(2), offhand: 'minecraft:shield',
    items: [
      ['minecraft:diamond_axe', 1, { sharpness: 3 }],
      ['minecraft:diamond_sword', 1, { sharpness: 2 }],
      ['minecraft:bow', 1, { power: 2 }], ['minecraft:arrow', 16],
      ['minecraft:golden_apple', 8], ['minecraft:ender_pearl', 3], ['minecraft:cooked_beef', 16],
    ],
  },
  'Mace': {
    icon: 'textures/ui/flypvp/mace', desc: 'Netherite mace PvP — wind charges and elytra dives.',
    armor: NETH, armorEnch: P(2), offhand: 'minecraft:shield',
    items: [
      ['minecraft:mace', 1, { breach: 3 }],
      ['minecraft:diamond_sword', 1, { sharpness: 3 }],
      ['minecraft:elytra', 1], ['minecraft:wind_charge', 16],
      ['minecraft:firework_rocket', 24], ['minecraft:golden_apple', 8],
      ['minecraft:ender_pearl', 4], ['minecraft:totem_of_undying', 1],
    ],
  },
  'DiaSMP': {
    icon: 'textures/ui/flypvp/diamond', desc: 'Diamond SMP kit — tools, totem and everyday gear.',
    armor: DIA, armorEnch: P(1), offhand: 'minecraft:shield',
    items: [
      ['minecraft:diamond_sword', 1, { sharpness: 2 }],
      ['minecraft:bow', 1, { power: 2 }], ['minecraft:arrow', 16],
      ['minecraft:diamond_pickaxe', 1, { efficiency: 3 }],
      ['minecraft:diamond_axe', 1, { efficiency: 2 }],
      ['minecraft:golden_apple', 8], ['minecraft:ender_pearl', 4],
      ['minecraft:bread', 16], ['minecraft:totem_of_undying', 1],
    ],
  },
  'MoneySMP': {
    icon: 'textures/ui/flypvp/netherite', desc: 'Netherite SMP kit — rich loadout with money and XP.',
    armor: NETH, armorEnch: P(2), offhand: 'minecraft:shield',
    items: [
      ['minecraft:netherite_sword', 1, { sharpness: 3 }],
      ['minecraft:bow', 1, { power: 3 }], ['minecraft:arrow', 16],
      ['minecraft:netherite_pickaxe', 1, { efficiency: 3 }],
      ['minecraft:golden_apple', 16], ['minecraft:ender_pearl', 6],
      ['minecraft:totem_of_undying', 2], ['minecraft:iron_ingot', 32],
      ['minecraft:experience_bottle', 16], ['minecraft:cooked_beef', 32],
    ],
  },
  'SMP': {
    icon: 'textures/ui/flypvp/iron', desc: 'Classic iron SMP kit — the original survival fight.',
    armor: IRON, armorEnch: P(1), offhand: 'minecraft:shield',
    items: [
      ['minecraft:iron_sword', 1, { sharpness: 2 }],
      ['minecraft:bow', 1, { power: 1 }], ['minecraft:arrow', 16],
      ['minecraft:iron_pickaxe', 1, { efficiency: 2 }],
      ['minecraft:golden_apple', 6], ['minecraft:ender_pearl', 2], ['minecraft:bread', 16],
    ],
  },
  'UHC': {
    icon: 'textures/ui/flypvp/uhc', desc: 'UHC kit — buckets and terrain, no healing spam.',
    armor: DIA, armorEnch: P(1), offhand: 'minecraft:shield',
    items: [
      ['minecraft:diamond_sword', 1, { sharpness: 2 }],
      ['minecraft:bow', 1, { power: 1, flame: 1 }], ['minecraft:arrow', 24],
      ['minecraft:water_bucket', 1], ['minecraft:lava_bucket', 1],
      ['minecraft:cobblestone', 32], ['minecraft:flint_and_steel', 1],
      ['minecraft:fishing_rod', 1], ['minecraft:golden_apple', 4], ['minecraft:golden_carrot', 16],
    ],
  },
  'NethPot': {
    icon: 'textures/ui/flypvp/pot', desc: 'Netherite pot PvP — splash healing and buffs.',
    armor: NETH, armorEnch: P(3, 3), offhand: 'minecraft:shield',
    items: [
      ['minecraft:netherite_sword', 1, { sharpness: 3 }],
      ['minecraft:bow', 1, { power: 2 }], ['minecraft:arrow', 16],
      ['minecraft:golden_apple', 6], ['minecraft:ender_pearl', 4], ['minecraft:totem_of_undying', 1],
    ],
    potions: [['strongHealing', 4], ['swiftness', 2], ['strength', 1]],
  },
  'DiaPot': {
    icon: 'textures/ui/flypvp/pot', desc: 'Diamond pot PvP — fast, potion-driven fights.',
    armor: DIA, armorEnch: P(2), offhand: 'minecraft:shield',
    items: [
      ['minecraft:diamond_sword', 1, { sharpness: 3 }],
      ['minecraft:bow', 1, { power: 2 }], ['minecraft:arrow', 8],
      ['minecraft:golden_apple', 6], ['minecraft:ender_pearl', 3], ['minecraft:totem_of_undying', 1],
    ],
    potions: [['strongHealing', 3], ['swiftness', 1], ['regeneration', 1]],
  },
  'Cart': {
    icon: 'textures/ui/flypvp/cart', desc: 'Crystal-cart style kit — TNT minecarts and rails.',
    armor: DIA, armorEnch: P(2), offhand: 'minecraft:shield',
    items: [
      ['minecraft:diamond_sword', 1, { sharpness: 3 }],
      ['minecraft:minecart_with_tnt', 4], ['minecraft:activator_rail', 16],
      ['minecraft:powered_rail', 8], ['minecraft:flint_and_steel', 1],
      ['minecraft:bow', 1, { power: 2 }], ['minecraft:arrow', 16],
      ['minecraft:golden_apple', 8], ['minecraft:ender_pearl', 3],
    ],
  },
  'SpearMace': {
    icon: 'textures/ui/flypvp/spear', desc: 'Spear + mace hybrid — reach, dives and wind charges.',
    armor: DIA, armorEnch: P(2), offhand: 'minecraft:shield',
    items: [
      ['minecraft:trident', 1, { loyalty: 3, impaling: 4 }],
      ['minecraft:mace', 1, { breach: 3 }],
      ['minecraft:wind_charge', 16], ['minecraft:firework_rocket', 16],
      ['minecraft:golden_apple', 8], ['minecraft:ender_pearl', 3],
      ['minecraft:enchanted_golden_apple', 1],
    ],
  },
};
const KIT_NAMES = Object.keys(KITS);
const TIERS = ['Unranked', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master'];
const NPC_DEFS = [
  { key: 'duels', name: '§cDuels', action: 'duels' },
  { key: 'ranked', name: '§bRanked', action: 'ranked' },
  { key: 'ffa', name: '§7Free-For-All', action: 'ffa' },
  { key: 'tournament', name: '§dTournaments', action: 'tournament' },
  { key: 'kits', name: '§aKits', action: 'kits' },
  { key: 'stats', name: '§9My Stats', action: 'stats' },
  { key: 'leader', name: '§eLeaderboard', action: 'leaderboard' },
];

// ------------------------------------------------------------- database
function loadDb() {
  try {
    const count = Number(world.getDynamicProperty('flypvp:chunks') || 0);
    let json = '';
    for (let i = 0; i < count; i++) json += String(world.getDynamicProperty(DB_KEY + i) || '');
    if (json) return JSON.parse(json);
  } catch (e) { console.warn('[FlyPvP] save corrupt, starting fresh: ' + e); }
  return null;
}
let db = loadDb() || {};
function normalizeDb() {
  db.version = 2;
  db.players ||= {}; db.requests ||= {}; db.queue ||= [];
  db.arenas ||= {}; db.matches ||= {}; db.tierRecords ||= {};
  db.tournaments ||= {}; db.sbCounter ||= 0;
  db.lobby ||= null; db.ffaArena ||= null;
  // v1 migrations
  if (!db.lobby && db.settings?.lobby) db.lobby = db.settings.lobby;
  if (Array.isArray(db.queues?.ranked)) db.queue = db.queues.ranked;
}
normalizeDb();
let saveTimer = 0;
function saveDb(now) {
  if (!now && system.currentTick - saveTimer < 100) return;
  saveTimer = system.currentTick;
  try {
    const json = JSON.stringify(db);
    const size = 24000, chunks = Math.ceil(json.length / size) || 1;
    const old = Number(world.getDynamicProperty('flypvp:chunks') || 0);
    for (let i = 0; i < chunks; i++) world.setDynamicProperty(DB_KEY + i, json.slice(i * size, (i + 1) * size));
    for (let i = chunks; i < old; i++) world.setDynamicProperty(DB_KEY + i, undefined);
    world.setDynamicProperty('flypvp:chunks', chunks);
  } catch (e) { console.warn('[FlyPvP] save failed: ' + e); }
}
function pdata(p) {
  const d = db.players[p.id] ||= {};
  d.name = p.name;
  d.rating ??= 0; d.wins ??= 0; d.losses ??= 0; d.kills ??= 0; d.deaths ??= 0;
  d.ffaKills ??= 0; d.tier ??= 'Unranked'; d.tourWins ??= 0; d.lastKit ??= 'Sword';
  d.mode ??= 'lobby'; d.sidebar ??= true;
  if (d.sidebar && !d.sbObj) { db.sbCounter += 1; d.sbObj = 'fp' + db.sbCounter; }
  return d;
}
const inMatch = (p) => !!db.matches[p.id];
const admin = (p) => !!(p.hasTag('admin') || p.hasTag('flypvp.admin') || p.hasTag('flypvp_admin'));
const tell = (p, msg) => { try { p.sendMessage(PREFIX + msg); } catch {} };
const byId = (id) => world.getAllPlayers().find((p) => p.id === id);
const online = () => world.getAllPlayers();
function safeLoc(p) { const l = p.location; return { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z), dim: p.dimension.id }; }
function tp(p, loc) {
  const dim = world.getDimension(loc.dim || p.dimension.id);
  p.teleport({ x: loc.x + 0.5, y: loc.y, z: loc.z + 0.5 }, { dimension: dim });
}
function setBlock(loc, x, y, z, type, overwrite) {
  try {
    const dim = world.getDimension(loc.dim);
    const bp = { x: loc.x + x, y: loc.y + y, z: loc.z + z };
    if (!overwrite && dim.getBlock(bp)?.typeId !== 'minecraft:air') return;
    dim.setBlock(bp, type);
  } catch {}
}
// ------------------------------------------------------------- items & kits
function makeItem(id, count = 1, ench) {
  const stack = new ItemStack(id, count);
  if (ench) {
    try {
      const c = stack.getComponent('minecraft:enchantable');
      if (c) for (const [name, lvl] of Object.entries(ench)) {
        try { const e = { type: new EnchantmentType('minecraft:' + name), level: lvl }; if (c.canAddEnchantment(e)) c.addEnchantment(e); } catch {}
      }
    } catch {}
  }
  return stack;
}
function makePotion(type, count = 1) {
  const stack = new ItemStack('minecraft:splash_potion', count);
  try {
    const c = stack.getComponent('minecraft:potion');
    if (c) { if (c.setPotionType) c.setPotionType(type); else c.potionType = type; }
  } catch {}
  return stack;
}
function clearInv(p) {
  try { p.getComponent('minecraft:inventory')?.container.clearAll(); } catch {}
  try { const eq = p.getComponent('minecraft:equippable'); if (eq) for (const s of ['Head', 'Chest', 'Legs', 'Feet', 'Offhand']) eq.setEquipment(s, undefined); } catch {}
}
function giveKit(p, kitName) {
  const kit = KITS[kitName];
  if (!kit) return false;
  pdata(p).lastKit = kitName;
  clearInv(p);
  const inv = p.getComponent('minecraft:inventory')?.container;
  if (!inv) return false;
  try {
    const eq = p.getComponent('minecraft:equippable');
    const slots = ['Head', 'Chest', 'Legs', 'Feet'];
    kit.armor.forEach((id, i) => { try { eq?.setEquipment(slots[i], makeItem(id, 1, kit.armorEnch)); } catch {} });
    if (kit.offhand) eq?.setEquipment('Offhand', makeItem(kit.offhand, 1));
  } catch {}
  let idx = 0;
  const put = (stack) => { try { inv.setItem(idx++, stack); } catch {} };
  kit.items.forEach(([id, n, ench]) => put(makeItem(id, n, ench)));
  (kit.potions || []).forEach(([type, n]) => put(makePotion(type, n)));
  return true;
}
function giveLobbyItems(p) {
  clearInv(p);
  const inv = p.getComponent('minecraft:inventory')?.container;
  if (!inv) return;
  [['minecraft:compass', 0], ['minecraft:nether_star', 1], ['minecraft:iron_sword', 2],
   ['minecraft:chest', 3], ['minecraft:paper', 4], ['minecraft:golden_apple', 5]].forEach(([id, slot]) => {
    try { inv.setItem(slot, new ItemStack(id, 1)); } catch {}
  });
}
function toLobby(p, silent) {
  const d = pdata(p); d.mode = 'lobby';
  delete db.matches[p.id];
  db.queue = db.queue.filter((id) => id !== p.id);
  if (db.lobby) tp(p, db.lobby);
  giveLobbyItems(p);
  if (!silent) tell(p, 'Back in the lobby. Right-click / use your lobby items or talk to an NPC.');
  saveDb();
}

// ------------------------------------------------------------- world building
function slab(loc, x1, x2, z1, z2, y, type, overwrite) {
  for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) setBlock(loc, x, y, z, type, overwrite);
}
function pillar(loc, x, z, y1, y2, type) { for (let y = y1; y <= y2; y++) setBlock(loc, x, y, z, type, true); }

function spawnNPCs(loc) {
  const dim = world.getDimension(loc.dim);
  const pads = stationPads(loc);
  pads.forEach((pad, i) => {
    const def = NPC_DEFS[i];
    try {
      for (const e of dim.getEntities({ type: 'flypvp:npc_' + def.key })) e.remove();
    } catch {}
    try {
      const npc = dim.spawnEntity('flypvp:npc_' + def.key, { x: loc.x + pad.x + 0.5, y: loc.y + 1, z: loc.z + pad.z + 0.5 });
      npc.nameTag = def.name;
      npc.setDynamicProperty('flypvp:station', def.action);
      npc.addTag('flypvp_npc');
    } catch (e) {
      console.warn('[FlyPvP] NPC spawn failed (' + def.key + '): ' + e);
    }
  });
}
function stationPads(loc) {
  // 7 pads in a ring around the plaza edge, facing the centre tree.
  const spots = [[-14, -14], [0, -16], [14, -14], [16, 0], [14, 14], [0, 16], [-14, 14], [-16, 0]];
  return spots.slice(0, NPC_DEFS.length).map(([x, z]) => ({ x, z }));
}
const PAD_BLOCKS = ['flypvp:candy_cane', 'flypvp:ice_path', 'flypvp:plaza_path', 'flypvp:gold_trim', 'flypvp:plaza_tile', 'flypvp:ice_crystal', 'flypvp:gold_trim'];

function generateLobby(p) {
  const loc = safeLoc(p);
  db.lobby = { x: loc.x, y: loc.y, z: loc.z, dim: loc.dim };
  const T = (t) => 'flypvp:' + t;
  // plaza floor: checker tiles, path cross, candy border
  for (let x = -18; x <= 18; x++) for (let z = -18; z <= 18; z++) {
    const edge = Math.max(Math.abs(x), Math.abs(z)) === 18;
    const cross = x === 0 || z === 0;
    const type = edge ? T('candy_cane') : cross ? T('plaza_path') : ((x + z) % 2 === 0 ? T('plaza_tile') : T('ice_path'));
    setBlock(loc, x, -1, z, type, true);
  }
  // corner pillars with lanterns + lights
  for (const [cx, cz] of [[-18, -18], [18, -18], [-18, 18], [18, 18], [0, -18], [0, 18], [-18, 0], [18, 0]]) {
    pillar(loc, cx, cz, 0, 3, T('candy_cane'));
    setBlock(loc, cx, 4, cz, T('christmas_lantern'), true);
    setBlock(loc, cx, 5, cz, T('gold_trim'), true);
    setBlock(loc, cx, 2, cz, T('christmas_lights'), true);
  }
  // centre tree on a gingerbread mound
  slab(loc, -2, 2, -2, 2, 0, T('gingerbread'), true);
  pillar(loc, 0, 0, 1, 4, 'minecraft:spruce_log');
  for (const [r, y] of [[2, 5], [2, 6], [1, 7], [1, 8]]) {
    const ring = [];
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
      if (Math.max(Math.abs(x), Math.abs(z)) !== r && !(r === 1 && x === 0 && z === 0)) continue;
      ring.push([x, z]);
    }
    ring.forEach(([x, z], i) => setBlock(loc, x, y, z, i % 3 === 0 ? T('ornament') : i % 3 === 1 ? T('christmas_lights') : T('tree_leaves'), true));
    if (r === 1) setBlock(loc, 0, y, 0, T('tree_leaves'), true);
  }
  setBlock(loc, 0, 9, 0, T('christmas_star'), true);
  // presents around the tree
  [[3, 2, 'present_red'], [-3, 1, 'present_green'], [2, -3, 'present_green'], [-2, -3, 'present_red']].forEach(([x, z, b]) => {
    setBlock(loc, x, 0, z, T(b), true); setBlock(loc, x, 1, z, T(b), true);
  });
  // two market stalls (north-east / south-west)
  for (const [sx, sz, flip] of [[10, -10, 1], [-10, 10, -1]]) {
    slab(loc, sx - 2, sx + 2, sz - 1, sz + 1, 0, T('gingerbread'), true);
    for (const dx of [-2, 2]) pillar(loc, sx + dx, sz - flip, 1, 3, 'minecraft:spruce_log');
    for (const dx of [-2, 2]) pillar(loc, sx + dx, sz + flip, 1, 3, 'minecraft:spruce_log');
    slab(loc, sx - 3, sx + 3, sz - 2, sz + 2, 4, T('gingerbread_roof'), true);
    slab(loc, sx - 3, sx + 3, sz - 2, sz + 2, 3, T('christmas_wool'), true);
    slab(loc, sx - 2, sx + 2, sz, sz, 1, T('frozen_glass'), true);
    setBlock(loc, sx, 2, sz, T('christmas_lantern'), true);
    setBlock(loc, sx - 1, 2, sz, T('christmas_lights'), true);
    setBlock(loc, sx + 1, 2, sz, T('christmas_lights'), true);
  }
  // station pads + rug blocks
  stationPads(loc).forEach((pad, i) => {
    slab(loc, pad.x - 1, pad.x + 1, pad.z - 1, pad.z + 1, 0, PAD_BLOCKS[i], true);
    setBlock(loc, pad.x, 0, pad.z, 'minecraft:spruce_log', true);
  });
  spawnNPCs(loc);
  saveDb(true);
  tell(p, '§aFlyPvP lobby generated! §f7 NPC stations around the plaza. Use a flat area for best results.');
}

function generateArenas(p) {
  const base = safeLoc(p);
  const arenaLoc = (i) => ({ x: base.x + i * 40, y: base.y, z: base.z + 60, dim: base.dim });
  KIT_NAMES.forEach((kit, i) => {
    const a = arenaLoc(i);
    slab(a, -10, 10, -12, 12, -1, 'minecraft:stone_bricks', true);
    slab(a, -10, 10, -12, 12, -2, 'minecraft:bedrock', true);
    for (let x = -10; x <= 10; x++) { setBlock(a, x, -1, -12, 'flypvp:ice_path', true); setBlock(a, x, -1, 12, 'flypvp:ice_path', true); }
    for (let z = -12; z <= 12; z++) { setBlock(a, -10, -1, z, 'flypvp:ice_path', true); setBlock(a, 10, -1, z, 'flypvp:ice_path', true); }
    // low perimeter so players stay in, with 4 corner lanterns
    for (let x = -10; x <= 10; x++) { setBlock(a, x, 0, -12, 'minecraft:iron_bars', false); setBlock(a, x, 0, 12, 'minecraft:iron_bars', false); }
    for (let z = -12; z <= 12; z++) { setBlock(a, -10, 0, z, 'minecraft:iron_bars', false); setBlock(a, 10, 0, z, 'minecraft:iron_bars', false); }
    for (const [cx, cz] of [[-10, -12], [10, -12], [-10, 12], [10, 12]]) {
      setBlock(a, cx, 1, cz, 'flypvp:candy_cane', true);
      setBlock(a, cx, 2, cz, 'flypvp:christmas_lantern', true);
    }
    // centre mark + spawn pads
    setBlock(a, 0, 0, 0, 'flypvp:gold_trim', true);
    setBlock(a, -6, 0, 0, 'minecraft:red_concrete', true);
    setBlock(a, 6, 0, 0, 'minecraft:blue_concrete', true);
    db.arenas[kit] = { x: a.x, y: a.y, z: a.z, dim: a.dim, p1: { x: a.x - 6, y: a.y, z: a.z, dim: a.dim }, p2: { x: a.x + 6, y: a.y, z: a.z, dim: a.dim } };
  });
  const f = arenaLoc(KIT_NAMES.length);
  slab(f, -14, 14, -14, 14, -1, 'minecraft:mossy_cobblestone', true);
  slab(f, -14, 14, -14, 14, -2, 'minecraft:bedrock', true);
  for (let x = -14; x <= 14; x++) { setBlock(f, x, -1, -14, 'flypvp:candy_cane', true); setBlock(f, x, -1, 14, 'flypvp:candy_cane', true); }
  for (let z = -14; z <= 14; z++) { setBlock(f, -14, -1, z, 'flypvp:candy_cane', true); setBlock(f, 14, -1, z, 'flypvp:candy_cane', true); }
  db.ffaArena = { x: f.x, y: f.y, z: f.z, dim: f.dim };
  saveDb(true);
  tell(p, `§aGenerated ${KIT_NAMES.length} kit arenas + FFA arena east of here.`);
}
// ------------------------------------------------------------- matches
function heal(p) {
  try { p.getComponent('minecraft:health')?.setCurrentValue(p.getComponent('minecraft:health').getMaxValue()); } catch {}
  try { p.getComponent('minecraft:hunger')?.setCurrentValue(20); } catch {}
}
function startMatch(a, b, kit, mode, extra = {}) {
  const arena = db.arenas[kit];
  if (!arena || !KITS[kit]) { tell(a, 'No arena for this kit yet. An admin can run /flypvp:admin → Generate arenas.'); return false; }
  const id = mode + '|' + kit + '|' + system.currentTick;
  const rec = { id, opponent: b.id, kit, mode, started: Date.now(), ...extra };
  db.matches[a.id] = rec;
  db.matches[b.id] = { id, opponent: a.id, kit, mode, started: rec.started, ...extra };
  [a, b].forEach((p, i) => {
    const d = pdata(p); d.mode = 'match'; d.lastKit = kit;
    heal(p);
    tp(p, i === 0 ? arena.p1 : arena.p2);
    giveKit(p, kit);
  });
  tell(a, `§aMatch started vs §f${b.name}§a — kit §f${kit}§a. Good luck!`);
  tell(b, `§aMatch started vs §f${a.name}§a — kit §f${kit}§a. Good luck!`);
  saveDb(true);
  return true;
}
function eloDelta(aRating, bRating, win) {
  const expected = 1 / (1 + Math.pow(10, (bRating - aRating) / 400));
  return Math.round(win ? 32 * (1 - expected) : -32 * expected);
}
function endMatch(loser, winner, reason) {
  const rec = loser ? db.matches[loser.id] : null;
  if (!rec) return;
  const opp = byId(rec.opponent);
  delete db.matches[loser.id];
  if (opp) delete db.matches[opp.id];
  const ld = pdata(loser), wd = winner ? pdata(winner) : null;
  ld.deaths += 1; ld.losses += 1;
  if (winner) {
    wd.wins += 1; wd.kills += 1;
    if (rec.mode === 'ranked') {
      const swing = eloDelta(wd.rating, ld.rating, true);
      wd.rating = Math.max(0, wd.rating + swing);
      ld.rating = Math.max(0, ld.rating - Math.max(5, Math.abs(eloDelta(ld.rating, wd.rating, false))));
    }
    if (rec.mode === 'tournament') {
      wd.tourWins += 1;
      const t = db.tournaments[rec.tournamentId];
      if (t) advanceTournament(t, winner.id);
    }
    if (rec.mode === 'tiertest') recordTierTest(winner, loser, rec);
    tell(winner, `§aVictory! ${reason || 'You won the match.'} +1 win`);
    tell(loser, `§cDefeat. ${reason || ''} Returned to lobby.`);
    if (opp && opp.id !== winner.id) tell(opp, 'Match ended, returned to lobby.');
  } else {
    tell(loser, '§cMatch ended with no winner. Returned to lobby.');
    if (opp) tell(opp, 'Match ended with no winner. Returned to lobby.');
  }
  system.runTimeout(() => { if (loser.isValid) toLobby(loser, true); if (winner?.isValid) toLobby(winner, true); if (opp?.isValid && opp.id !== winner?.id) toLobby(opp, true); }, 40);
  saveDb(true);
}
function leaveMatch(p) {
  const rec = db.matches[p.id];
  if (!rec) return false;
  const opp = byId(rec.opponent);
  const copy = { ...rec };
  delete db.matches[p.id];
  if (opp) {
    delete db.matches[opp.id];
    const wd = pdata(opp); wd.wins += 1; wd.kills += 1;
    if (copy.mode === 'tournament') { const t = db.tournaments[copy.tournamentId]; if (t) advanceTournament(t, opp.id); }
    if (copy.mode === 'tiertest') recordTierTest(opp, p, copy);
    tell(opp, `§a${p.name} left — you win by forfeit!`);
    system.runTimeout(() => { if (opp.isValid) toLobby(opp, true); }, 20);
  }
  const d = pdata(p); d.deaths += 1; d.losses += 1;
  tell(p, 'You forfeited the match.');
  toLobby(p, true);
  saveDb(true);
  return true;
}
function recordTierTest(winner, loser, rec) {
  const targetId = rec.testFor;
  const t = db.tierRecords[targetId] ||= { wins: 0, attempts: 0, byTier: {} };
  const wd = pdata(winner);
  t.attempts += 1; t.wins += 1;
  const bt = t.byTier[rec.targetTier] ||= { wins: 0, attempts: 0 };
  bt.wins += 1; bt.attempts += 1;
  if (bt.wins >= 2 && TIERS.indexOf(wd.tier) < TIERS.indexOf(rec.targetTier)) {
    wd.tier = rec.targetTier;
    wd.rating = Math.max(wd.rating, 100 * TIERS.indexOf(rec.targetTier));
    tell(winner, `§aTier test passed! You are now §f${rec.targetTier}§a.`);
  }
}

// ------------------------------------------------------------- modes
function requestDuel(p, target, kit) {
  if (inMatch(p) || inMatch(target)) return tell(p, 'Someone is already in a match.');
  db.requests[target.id] = { from: p.id, fromName: p.name, kit, at: Date.now() };
  tell(p, `Duel request sent to §f${target.name}§r (§e${kit}§r).`);
  tell(target, `§e${p.name}§r challenged you to a §e${kit}§r duel! Use the Duels menu or §e/flypvp:duel accept§r.`);
  saveDb();
}
function acceptDuel(p) {
  const r = db.requests[p.id];
  if (!r) return tell(p, 'No pending duel request.');
  const from = byId(r.from);
  delete db.requests[p.id];
  if (!from?.isValid) return tell(p, 'Challenger is offline.');
  startMatch(from, p, KITS[r.kit] ? r.kit : 'Sword', 'duel');
}
function queueRanked(p, kit) {
  const d = pdata(p); d.mode = 'lobby';
  if (!db.queue.includes(p.id)) db.queue.push(p.id);
  tell(p, `Queued for ranked (§e${kit}§r). Waiting for an opponent…`);
  saveDb();
  // try to pair immediately with the first other queued player
  const otherId = db.queue.find((id) => id !== p.id);
  const other = otherId && byId(otherId);
  if (other && !inMatch(other) && !inMatch(p)) {
    db.queue = db.queue.filter((id) => id !== p.id && id !== otherId);
    startMatch(p, other, KITS[kit] ? kit : 'Sword', 'ranked');
  }
}
function joinFFA(p, kit) {
  if (!db.ffaArena) return tell(p, 'FFA arena not generated yet. Admin: /flypvp:admin → Generate arenas.');
  const d = pdata(p); d.mode = 'ffa';
  tp(p, { x: db.ffaArena.x + (Math.random() * 17 - 8), y: db.ffaArena.y, z: db.ffaArena.z + (Math.random() * 17 - 8), dim: db.ffaArena.dim });
  heal(p);
  giveKit(p, KITS[kit] ? kit : d.lastKit);
  tell(p, `§aFFA joined with §f${d.lastKit}§a. Respawning keeps your kit. Use /flypvp:lobby to leave.`);
  saveDb();
}
function startTierTest(p, tester, targetTier) {
  const kit = pdata(tester).lastKit;
  if (inMatch(tester)) return tell(tester, 'Finish your current match first.');
  if (!startMatch(tester, p, kit, 'tiertest', { testFor: p.id, targetTier })) return;
  tell(p, `§e${tester.name}§r is taking a §e${targetTier}§r tier test against you. Beat them to stop the promotion!`);
}
// tournaments ------------------------------------------------------------
function createTournament(p, kit) {
  db.tournaments ||= {};
  const id = 't' + Date.now();
  db.tournaments[id] = { id, kit: KITS[kit] ? kit : 'Sword', status: 'open', round: 1, players: [p.id], matches: [], matchStarted: false };
  tell(p, `Tournament created (${id}). Players join with /flypvp:tournament join <id>.`);
  saveDb(true);
  return id;
}
function advanceTournament(t, winnerId) {
  const m = t.matches.find((x) => !x.done && (x.a === winnerId || x.b === winnerId));
  if (m) { m.done = true; m.winner = winnerId; }
  const remaining = t.players.filter((id) => !t.matches.some((x) => x.done && x.winner !== id && (x.a === id || x.b === id)));
  if (remaining.length === 1) {
    t.status = 'complete';
    const champ = byId(remaining[0]);
    if (champ) { pdata(champ).tourWins += 1; tell(champ, '§a🏆 You won the tournament!'); }
    online().forEach((q) => tell(q, `§eTournament ${t.id} finished. Champion: §f${champ?.name || remaining[0]}`));
  }
  t.matchStarted = false;
  saveDb(true);
}
function launchTournamentMatch(t) {
  if (t.status !== 'open' || t.matchStarted) return;
  const alive = t.players.filter((id) => !t.matches.some((x) => x.done && x.winner !== id && (x.a === id || x.b === id)));
  const free = alive.filter((id) => { const pl = byId(id); return pl?.isValid && !inMatch(pl); });
  if (free.length < 2) return;
  const [a, b] = free.slice(0, 2).map(byId);
  const ok = startMatch(a, b, t.kit, 'tournament', { tournamentId: t.id });
  if (ok) { t.matches.push({ a: a.id, b: b.id, done: false }); t.matchStarted = true; }
  saveDb(true);
}
// ------------------------------------------------------------- scoreboard HUD
// Sidebar via per-player scoreboard objectives (1.21+ API) with /scoreboard
// command fallbacks, all wrapped so HUD problems can never crash gameplay.
function sbLines(p) {
  const d = pdata(p);
  const rec = db.matches[p.id];
  const lines = [];
  lines.push(['§c§lFlyPvP', 100]);
  lines.push(['§7Mode: ' + (rec ? rec.mode + ' · ' + rec.kit : d.mode === 'ffa' ? 'FFA' : 'Lobby'), 90]);
  lines.push(['§7Kit: §f' + d.lastKit, 80]);
  lines.push(['§7Rating: §e' + d.rating + ' §7(' + d.tier + ')', 70]);
  lines.push(['§7W-L: §a' + d.wins + '§7-§c' + d.losses, 60]);
  lines.push(['§7Kills: §f' + d.kills + '  §7Deaths: §f' + d.deaths, 50]);
  if (d.mode === 'ffa') lines.push(['§7FFA kills: §d' + d.ffaKills, 40]);
  else if (rec) { const opp = byId(rec.opponent); lines.push(['§7Opponent: §f' + (opp?.name || '…'), 40]); }
  else lines.push(['§7Queue: §f' + db.queue.length, 40]);
  lines.push(['§8v' + BUILD, 10]);
  return lines;
}
function ensureSidebar(p) {
  const d = pdata(p);
  if (!d.sidebar) return;
  try {
    const sb = world.scoreboard;
    let obj = sb.getObjective(d.sbObj);
    if (!obj) obj = sb.addObjective(d.sbObj, 'FlyPvP');
    const lines = sbLines(p);
    try { obj.setDisplaySlot ? obj.setDisplaySlot('sidebar') : null; } catch {}
    try { p.runCommand('scoreboard players setdisplay sidebar ' + d.sbObj); } catch {}
    for (const [text, score] of lines) {
      try { obj.setScore(text, score); } catch {}
      try { p.runCommand(`scoreboard players set "${text.replace(/"/g, '\\"')}" ${d.sbObj} ${score}`); } catch {}
    }
  } catch {}
}
function hideSidebar(p) {
  const d = pdata(p);
  try { p.runCommand('scoreboard players setdisplay sidebar'); } catch {}
  try { const o = world.scoreboard.getObjective(d.sbObj); if (o && o.remove) o.remove(); d.sbObj = null; } catch {}
}
function clearPlayerScore(p) { hideSidebar(p); }

// ------------------------------------------------------------- menus (custom UI)
function form(p, make) {
  try { make().show(p).then(() => {}).catch(() => {}); } catch {}
}
function openMain(p) {
  const f = new ActionFormData()
    .title('§c§lFlyPvP §7· §ePvP Practice')
    .body('§7Choose a mode, or walk to an NPC in the plaza.\n§8v' + BUILD + ' · Talk to the skinned NPCs!')
    .button('§lDuels\n§7Challenge a player', 'textures/ui/flypvp/duels')
    .button('§lRanked\n§7Climb the ladder', 'textures/ui/flypvp/ranked')
    .button('§lFree-For-All\n§7Everyone fights', 'textures/ui/flypvp/ffa')
    .button('§lTournaments\n§7Brackets & glory', 'textures/ui/flypvp/tournament')
    .button('§lKits\n§7Browse all ' + KIT_NAMES.length + ' kits', 'textures/ui/flypvp/kits')
    .button('§lMy Stats\n§7Rating, W/L, tier', 'textures/ui/flypvp/stats')
    .button('§lLeaderboard\n§7Top players', 'textures/ui/flypvp/leaderboard')
    .button('§lBack to Lobby\n§7Teleport home', 'textures/ui/flypvp/lobby');
  if (admin(p)) f.button('§c§lAdmin Panel\n§7Setup & tools', 'textures/ui/flypvp/admin');
  try {
    f.show(p).then((r) => {
      if (r.canceled) return;
      const sel = ['duels', 'ranked', 'ffa', 'tournament', 'kits', 'stats', 'leaderboard', 'lobby', 'admin'][r.selection];
      const actions = { duels: duelMenu, ranked: rankedMenu, ffa: ffaMenu, tournament: tournamentMenu, kits: kitBrowser, stats: (x) => showStats(x, x), leaderboard: leaderMenu, lobby: (x) => toLobby(x), admin: adminMenu };
      actions[sel]?.(p);
    }).catch(() => {});
  } catch {}
}
function kitPicker(p, title, onPick) {
  const f = new ActionFormData().title(title).body('Pick a kit:');
  KIT_NAMES.forEach((k) => f.button('§l' + k + '\n§7' + KITS[k].desc, KITS[k].icon));
  f.button('§7« Back', 'textures/ui/flypvp/back');
  try {
    f.show(p).then((r) => {
      if (r.canceled) return;
      if (r.selection === KIT_NAMES.length) return openMain(p);
      onPick(KIT_NAMES[r.selection]);
    }).catch(() => {});
  } catch {}
}
function playerPicker(p, title, onPick) {
  const others = online().filter((x) => x.id !== p.id);
  if (!others.length) return tell(p, 'No other players online.');
  const f = new ActionFormData().title(title).body('Pick a player:');
  others.forEach((x) => f.button('§l' + x.name + '\n§7Rating ' + pdata(x).rating + ' · ' + pdata(x).tier));
  f.button('§7« Back', 'textures/ui/flypvp/back');
  try {
    f.show(p).then((r) => {
      if (r.canceled) return;
      if (r.selection === others.length) return openMain(p);
      onPick(others[r.selection]);
    }).catch(() => {});
  } catch {}
}
function duelMenu(p) {
  playerPicker(p, '§cDuels', (target) => kitPicker(p, '§cPick duel kit', (kit) => requestDuel(p, target, kit)));
}
function rankedMenu(p) {
  kitPicker(p, '§bRanked', (kit) => queueRanked(p, kit));
}
function ffaMenu(p) {
  kitPicker(p, '§7Free-For-All', (kit) => joinFFA(p, kit));
}
function kitBrowser(p) {
  const f = new ActionFormData().title('§aKits').body('All ' + KIT_NAMES.length + ' FlyPvP kits. Pick one to equip it in VIP practice (or use it in a duel / FFA).');
  KIT_NAMES.forEach((k) => f.button('§l' + k + '\n§7' + KITS[k].desc, KITS[k].icon));
  f.button('§7« Back', 'textures/ui/flypvp/back');
  try {
    f.show(p).then((r) => {
      if (r.canceled) return;
      if (r.selection === KIT_NAMES.length) return openMain(p);
      const kit = KIT_NAMES[r.selection];
      if (pdata(p).mode === 'ffa') joinFFA(p, kit);
      else { giveKit(p, kit); tell(p, `Equipped §e${kit}§r kit kit (practice). Duels and FFA use the same loadout.`); }
    }).catch(() => {});
  } catch {}
}
function showStats(p, target) {
  const d = pdata(target);
  const wr = d.wins + d.losses ? Math.round((d.wins / (d.wins + d.losses)) * 100) : 0;
  tell(p, `§e${target.name}§r — Rating §b${d.rating}§r (${d.tier}) · W §a${d.wins}§r-L §c${d.losses}§r (${wr}%) · Kills ${d.kills} · FFA kills ${d.ffaKills} · Tourney wins ${d.tourWins}`);
}
function leaderMenu(p) {
  const rows = Object.entries(db.players).sort((x, y) => (y[1].rating || 0) - (x[1].rating || 0)).slice(0, 10);
  if (!rows.length) return tell(p, 'No ranked players yet — be the first!');
  tell(p, '§e§lTop FlyPvP players:\n' + rows.map(([id, d], i) => `§${i === 0 ? 'c' : i === 1 ? 'e' : i === 2 ? 'a' : '7'}#${i + 1} ${d.name || id} §7— §b${d.rating || 0}§7 (${d.tier || 'Unranked'}) W${d.wins || 0}`).join('\n'));
  openMain(p);
}
function tournamentMenu(p) {
  const list = Object.values(db.tournaments || {});
  const f = new ActionFormData().title('§dTournaments').body(list.length ? 'Pick a tournament to join*' : 'No tournaments yet. Create one from the admin panel or /flypvp:tournament create');
  list.forEach((t) => f.button(`§l${t.id}\n§7${t.kit} · ${t.status} · ${t.players.length} players`, 'textures/ui/flypvp/tournament'));
  f.button('§7« Back', 'textures/ui/flypvp/back');
  try {
    f.show(p).then((r) => {
      if (r.canceled) return;
      if (r.selection >= list.length) return openMain(p);
      const t = list[r.selection];
      if (t.status !== 'open') return tell(p, 'That tournament is not joinable.');
      if (!t.players.includes(p.id)) t.players.push(p.id);
      tell(p, `Joined tournament §e${t.id}§r (${t.players.length} players). Matches start automatically.`);
      saveDb(true);
      launchTournamentMatch(t);
    }).catch(() => {});
  } catch {}
}
function adminMenu(p) {
  if (!admin(p)) return tell(p, 'Admin only. Tag yourself with §eflypvp_admin§r first.');
  const f = new ActionFormData().title('§cAdmin Panel').body('Setup and tools for FlyPvP v' + BUILD);
  ['§lGenerate Lobby\n§7Plaza, tree, stalls, NPCs', '§lGenerate Arenas\n§7Kit arenas + FFA',
    '§lCreate Tournament\n§7Pick a kit', '§lAward Tier\n§7Promote a player',
    '§lDiagnostics\n§7Counts & version'].forEach((t) => f.button(t, 'textures/ui/flypvp/admin'));
  f.button('§7« Back', 'textures/ui/flypvp/back');
  try {
    f.show(p).then((r) => {
      if (r.canceled) return;
      if (r.selection === 5) return openMain(p);
      if (r.selection === 0) generateLobby(p);
      else if (r.selection === 1) generateArenas(p);
      else if (r.selection === 2) kitPicker(p, 'Tournament kit', (kit) => createTournament(p, kit));
      else if (r.selection === 3) playerPicker(p, 'Award tier to…', (target) => {
        const m = new ModalFormData().title('Award tier').textField('Tier name (' + TIERS.join('/') + ')', 'Gold');
        m.show(target === p ? p : p).then((mr) => {
          if (mr.canceled) return;
          const tier = TIERS.includes(mr.formValues[0]) ? mr.formValues[0] : 'Bronze';
          pdata(target).tier = tier;
          tell(p, `Set §f${target.name}§r tier to §e${tier}§r.`);
          tell(target, `Your tier is now §e${tier}§r!`);
          saveDb(true);
        }).catch(() => {});
      });
      else if (r.selection === 4) tell(p, `FlyPvP v${BUILD} · Online ${online().length} · Records ${Object.keys(db.players).length} · Queue ${db.queue.length} · Matches ${Object.keys(db.matches).length / 2} · Tournaments ${Object.keys(db.tournaments || {}).length}`);
    }).catch(() => {});
  } catch {}
}
function helpText(p) {
  tell(p, ['§c§lFlyPvP v' + BUILD + ' — PvP practice',
    '§e/flypvp:menu§7 menu · §e/flypvp:lobby§7 lobby',
    '§e/flypvp:duel <player> [kit]§7 challenge · §e/flypvp:duel accept§7 accept',
    '§e/flypvp:ffa [kit]§7 free-for-all · §e/flypvp:kit§7 kits',
    '§e/flypvp:ranked [kit]§7 ranked queue · §e/flypvp:stats§7 your stats',
    '§e/flypvp:leaderboard§7 top players · §e/flypvp:tournament§7 tournaments',
    '§e/flypvp:sidebar <on|off>§7 toggle scoreboard sidebar',
    'Admins: §e/flypvp:admin§7 panel (tag §eflypvp_admin§r)'].join('\n'));
}
// ------------------------------------------------------------- events
world.afterEvents.playerSpawn.subscribe((ev) => {
  const p = ev.player;
  const d = pdata(p);
  if (ev.initialSpawn) {
    tell(p, `Welcome to §cFlyPvP§r v${BUILD}! Use §e/flypvp:menu§r or talk to a plaza NPC.`);
    if (db.lobby && !inMatch(p)) system.runTimeout(() => { if (p.isValid) { tp(p, db.lobby); giveLobbyItems(p); } }, 10);
  }
  ensureSidebar(p);
  saveDb();
});
world.afterEvents.playerDie.subscribe((ev) => {
  const dead = ev.player;
  const d = pdata(dead);
  const rec = db.matches[dead.id];
  if (rec) {
    const killer = byId(rec.opponent);
    if (killer?.isValid) endMatch(dead, killer, `${dead.name} died.`);
    else endMatch(dead, null);
    return;
  }
  if (d.mode === 'ffa' && ev.damageSource?.damagingEntity?.typeId === 'minecraft:player') {
    const killer = ev.damageSource.damagingEntity;
    const kd = pdata(killer);
    kd.kills += 1; kd.ffaKills += 1;
    d.deaths += 1;
    tell(killer, `§aFFA kill! §f${kd.ffaKills} §aFFA kills total.`);
    saveDb();
  } else if (d.mode === 'ffa') {
    d.deaths += 1; saveDb();
  }
  // FFA / lobby respawn keeps the player's last kit (handled in playerSpawn-equivalent below)
  system.runTimeout(() => {
    if (!dead.isValid) return;
    if (d.mode === 'ffa') { heal(dead); giveKit(dead, d.lastKit); }
    else if (d.mode === 'match') { /* match already cleaned up */ toLobby(dead, true); }
  }, 30);
});
world.afterEvents.playerLeave.subscribe((ev) => {
  const p = ev.player;
  if (inMatch(p)) leaveMatch(p);
  db.queue = db.queue.filter((id) => id !== p.id);
  clearPlayerScore(p);
  saveDb(true);
});
world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  const target = ev.target;
  if (!target.hasTag?.('flypvp_npc')) return;
  const action = target.getDynamicProperty?.('flypvp:station');
  const p = ev.player;
  system.runTimeout(() => {
    const actions = { duels: duelMenu, ranked: rankedMenu, ffa: ffaMenu, tournament: tournamentMenu, kits: kitBrowser, stats: (x) => showStats(x, x), leaderboard: leaderMenu };
    (actions[action] || openMain)(p);
  }, 1);
});
world.afterEvents.itemUse.subscribe((ev) => {
  const p = ev.source;
  if (pdata(p).mode !== 'lobby' || inMatch(p)) return;
  const id = ev.itemStack?.typeId;
  const map = {
    'minecraft:compass': () => openMain(p),
    'minecraft:nether_star': () => rankedMenu(p),
    'minecraft:iron_sword': () => duelMenu(p),
    'minecraft:chest': () => kitBrowser(p),
    'minecraft:paper': () => showStats(p, p),
    'minecraft:golden_apple': () => leaderMenu(p),
  };
  map[id]?.();
});
system.runInterval(() => {
  try {
    for (const p of online()) {
      ensureSidebar(p);
      const d = pdata(p);
      if (d.mode === 'match' && !db.matches[p.id]) d.mode = 'lobby';
    }
    for (const t of Object.values(db.tournaments || {})) if (t.status === 'open') launchTournamentMatch(t);
    // ranked pairing pass
    if (db.queue.length >= 2) {
      const a = byId(db.queue[0]), b = byId(db.queue[1]);
      if (a?.isValid && b?.isValid && !inMatch(a) && !inMatch(b)) {
        db.queue = db.queue.slice(2);
        startMatch(a, b, pdata(a).lastKit, 'ranked');
      }
    }
    saveDb();
  } catch (e) { console.warn('[FlyPvP] tick error: ' + e); }
}, 100);

// ------------------------------------------------------------- custom commands
function cmd(name, desc, params, run) {
  try {
    world.beforeEvents.startup.subscribe((ev) => {
      ev.customCommandRegistry.registerCommand({
        name, description: desc, permissionLevel: CommandPermissionLevel.Any,
        mandatoryParameters: params.slice(0, 1).map((p) => ({ name: p[0], type: p[1] })),
        optionalParameters: params.slice(1).map((p) => ({ name: p[0], type: p[1] })),
      }, (origin, args) => { try { run(origin.sourceEntity, args); return { status: 0, message: 'FlyPvP command accepted.' }; } catch (e) { console.warn('[FlyPvP] cmd ' + name + ' error: ' + e); } });
    });
  } catch (e) { console.warn('[FlyPvP] command register failed ' + name + ': ' + e); }
}
const P_PLAYER = 'player', P_STRING = 'string';
cmd('flypvp:menu', 'Open the FlyPvP menu', [], (p) => p && openMain(p));
cmd('flypvp:lobby', 'Return to the FlyPvP lobby', [], (p) => { if (!p) return; if (inMatch(p)) leaveMatch(p); else toLobby(p); });
cmd('flypvp:duel', 'Challenge a player to a kit duel (or accept)', [['target', P_STRING], ['kit', P_STRING]], (p, a) => {
  if (!p) return;
  const what = String(a.target || '');
  if (what.toLowerCase() === 'accept') return acceptDuel(p);
  const target = online().find((x) => x.name.toLowerCase() === what.toLowerCase());
  if (!target) return tell(p, 'Player not found online.');
  requestDuel(p, target, KITS[a.kit] ? a.kit : pdata(p).lastKit);
});
cmd('flypvp:ffa', 'Join free-for-all (optional kit)', [['kit', P_STRING]], (p, a) => p && joinFFA(p, a.kit));
cmd('flypvp:kit', 'Browse / equip kits', [], (p) => p && kitBrowser(p));
cmd('flypvp:ranked', 'Queue for a ranked match (optional kit)', [['kit', P_STRING]], (p, a) => p && queueRanked(p, KITS[a.kit] ? a.kit : pdata(p).lastKit));
cmd('flypvp:stats', 'Show your stats', [], (p) => p && showStats(p, p));
cmd('flypvp:leaderboard', 'Top ranked players', [], (p) => p && leaderMenu(p));
cmd('flypvp:sidebar', 'Toggle the scoreboard sidebar (on|off)', [['state', P_STRING]], (p, a) => {
  if (!p) return;
  const d = pdata(p);
  d.sidebar = String(a.state || 'on').toLowerCase() !== 'off';
  if (d.sidebar) ensureSidebar(p); else hideSidebar(p);
  tell(p, 'Sidebar ' + (d.sidebar ? '§aon' : '§coff') + '.');
  saveDb(true);
});
cmd('flypvp:tournament', 'Tournaments: create|join <id>|list', [['action', P_STRING], ['arg', P_STRING]], (p, a) => {
  if (!p) return;
  const act = String(a.action || 'list').toLowerCase();
  if (act === 'create') {
    if (!admin(p)) return tell(p, 'Only admins can create tournaments. Use /flypvp:tournament join <id> to play.');
    createTournament(p, KITS[a.arg] ? a.arg : 'Sword');
  } else if (act === 'join') {
    const t = db.tournaments?.[a.arg];
    if (!t) return tell(p, 'Tournament not found. Try /flypvp:tournament list.');
    if (!t.players.includes(p.id)) t.players.push(p.id);
    tell(p, `Joined §e${t.id}§r (${t.players.length} players).`);
    saveDb(true);
    launchTournamentMatch(t);
  } else {
    const list = Object.values(db.tournaments || {});
    tell(p, list.length ? 'Tournaments: ' + list.map((t) => `${t.id} (${t.kit}, ${t.players.length}p, ${t.status})`).join(' · ') : 'No tournaments yet. Admins: /flypvp:tournament create [kit]');
  }
});
cmd('flypvp:help', 'FlyPvP help', [], (p) => p && helpText(p));
cmd('flypvp:admin', 'FlyPvP admin panel (generation, tournaments, tiers)', [], (p) => p && adminMenu(p));
cmd('flypvp:staff', 'Same as /flypvp:admin', [], (p) => p && adminMenu(p));
cmd('flypvp:tiertest', 'Take a tier test against an opponent', [['tier', P_STRING], ['opponent', P_STRING]], (p, a) => {
  if (!p) return;
  const opp = online().find((x) => x.name.toLowerCase() === String(a.opponent || '').toLowerCase());
  if (!opp) return tell(p, 'Opponent not found online.');
  if (!TIERS.includes(a.tier)) return tell(p, 'Tier must be one of: ' + TIERS.join(', '));
  startTierTest(opp, p, a.tier);
});
console.warn('[FlyPvP] v' + BUILD + ' loaded — ' + KIT_NAMES.length + ' kits, lobby NPCs, sidebar scoreboard.');




