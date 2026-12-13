// Coral Cove Angler — the cove's inhabitants and the market stall's stock.
//
// This file is pure data plus the two rules that read it: which species can
// bite in a given patch of water, and what a landed fish is worth at the
// stall. Keeping the tables here means the renderer and the simulation agree
// on colours, rarity names and prices without either owning the other.
//
// Zones run left to right across the cove: the shallow reef flat beside the
// dock, the coral garden in the middle, and the deep blue drop-off at the
// right edge. Casting further is riskier (stronger fish, longer fights) and
// pays better, which is the whole strategic shape of a day.

'use strict';

var CCA = window.CCA || (window.CCA = {});

CCA.W = 1280;
CCA.H = 720;
CCA.SURFACE_Y = 302;          // where sky meets sea
CCA.SAND_Y = 648;             // the seabed
CCA.DOCK_X = 372;             // where the angler stands

CCA.ZONES = [
  { id: 'shallows', name: 'Reef Shallows', x0: 470, x1: 700, colour: '#39d5c0' },
  { id: 'garden',   name: 'Coral Garden',  x0: 700, x1: 960, colour: '#1fb6d9' },
  { id: 'deep',     name: 'Blue Drop-off', x0: 960, x1: 1210, colour: '#1479c9' }
];

CCA.zoneAt = function (x) {
  for (var i = 0; i < CCA.ZONES.length; i++) {
    if (x >= CCA.ZONES[i].x0 && x < CCA.ZONES[i].x1) return CCA.ZONES[i];
  }
  return x < CCA.ZONES[0].x0 ? CCA.ZONES[0] : CCA.ZONES[CCA.ZONES.length - 1];
};

CCA.RARITIES = {
  common:    { label: 'Common',    colour: '#bfe8ff', stars: 1 },
  uncommon:  { label: 'Uncommon',  colour: '#7dffb0', stars: 2 },
  rare:      { label: 'Rare',      colour: '#57b6ff', stars: 3 },
  epic:      { label: 'Epic',      colour: '#c792ff', stars: 4 },
  legendary: { label: 'Legendary', colour: '#ffd94d', stars: 5 }
};

// Species table. `zones` weights how likely the fish is to bite in each zone
// (shallows / garden / deep). `fight` scales how hard it pulls during the
// reel fight; `depth` is how far below the surface it cruises, in pixels.
// Colours drive the procedural fish painter in render.js: body gradient from
// `top` to `belly`, `accent` for fins and markings, `pattern` one of
// stripes / bands / spots / plain / spines.
CCA.SPECIES = [
  { id: 'sardine', name: 'Silver Sardine', rarity: 'common', zones: [10, 4, 1],
    kg: [0.08, 0.35], pricePerKg: 60, fight: 0.35, depth: 70,
    top: '#8fb8c9', belly: '#eef7fa', accent: '#5d8fa3', pattern: 'plain', shape: 'slim' },
  { id: 'clownfish', name: 'Clownfish', rarity: 'common', zones: [9, 3, 0],
    kg: [0.1, 0.4], pricePerKg: 110, fight: 0.4, depth: 95,
    top: '#ff8a2a', belly: '#ffb15e', accent: '#ffffff', pattern: 'bands', shape: 'round' },
  { id: 'chromis', name: 'Blue Chromis', rarity: 'common', zones: [8, 6, 1],
    kg: [0.12, 0.5], pricePerKg: 95, fight: 0.45, depth: 85,
    top: '#2e7fe8', belly: '#9fd8ff', accent: '#ffd94d', pattern: 'plain', shape: 'round' },
  { id: 'tang', name: 'Regal Blue Tang', rarity: 'uncommon', zones: [4, 8, 2],
    kg: [0.3, 1.1], pricePerKg: 150, fight: 0.65, depth: 120,
    top: '#2456d6', belly: '#3f8cff', accent: '#ffe14d', pattern: 'stripes', shape: 'disc' },
  { id: 'snapper', name: 'Yellow Snapper', rarity: 'uncommon', zones: [3, 8, 4],
    kg: [0.5, 2.2], pricePerKg: 130, fight: 0.8, depth: 150,
    top: '#f2c230', belly: '#ffe9a8', accent: '#e07b2a', pattern: 'stripes', shape: 'slim' },
  { id: 'parrotfish', name: 'Rainbow Parrotfish', rarity: 'uncommon', zones: [2, 8, 3],
    kg: [0.6, 2.8], pricePerKg: 145, fight: 0.85, depth: 135,
    top: '#12b886', belly: '#7de8c3', accent: '#ff5e8a', pattern: 'spots', shape: 'round' },
  { id: 'puffer', name: 'Star Puffer', rarity: 'rare', zones: [2, 5, 3],
    kg: [0.4, 1.6], pricePerKg: 240, fight: 0.7, depth: 110,
    top: '#e8b93e', belly: '#fff3cf', accent: '#8a5a1d', pattern: 'spines', shape: 'ball' },
  { id: 'angelfish', name: 'Queen Angelfish', rarity: 'rare', zones: [1, 6, 4],
    kg: [0.5, 1.9], pricePerKg: 280, fight: 0.95, depth: 165,
    top: '#1d6fe0', belly: '#ffe14d', accent: '#123a8a', pattern: 'bands', shape: 'disc' },
  { id: 'lionfish', name: 'Lionfish', rarity: 'rare', zones: [0, 4, 5],
    kg: [0.4, 1.4], pricePerKg: 320, fight: 1.0, depth: 190,
    top: '#a83232', belly: '#f6e3d3', accent: '#5e1414', pattern: 'spines', shape: 'round' },
  { id: 'grouper', name: 'Coral Grouper', rarity: 'rare', zones: [0, 3, 7],
    kg: [1.2, 5.5], pricePerKg: 190, fight: 1.25, depth: 230,
    top: '#b0512f', belly: '#e8a87c', accent: '#5e2a14', pattern: 'spots', shape: 'round' },
  { id: 'barracuda', name: 'Great Barracuda', rarity: 'epic', zones: [0, 2, 7],
    kg: [1.5, 7.0], pricePerKg: 230, fight: 1.5, depth: 175,
    top: '#5d7d8c', belly: '#d7e6ec', accent: '#2e454f', pattern: 'stripes', shape: 'long' },
  { id: 'trevally', name: 'Giant Trevally', rarity: 'epic', zones: [0, 2, 6],
    kg: [2.0, 9.0], pricePerKg: 260, fight: 1.65, depth: 205,
    top: '#7d93a8', belly: '#eef4f8', accent: '#ffd94d', pattern: 'plain', shape: 'slim' },
  { id: 'mahi', name: 'Golden Mahi-Mahi', rarity: 'legendary', zones: [0, 1, 5],
    kg: [2.5, 11.0], pricePerKg: 420, fight: 1.85, depth: 155,
    top: '#1db954', belly: '#ffe14d', accent: '#0e7a8a', pattern: 'spots', shape: 'long' },
  { id: 'sunfish', name: 'Cove Sunfish', rarity: 'legendary', zones: [0, 1, 4],
    kg: [4.0, 16.0], pricePerKg: 350, fight: 1.6, depth: 250,
    top: '#9aa7b5', belly: '#e8edf2', accent: '#5d6b7a', pattern: 'spots', shape: 'disc' }
];

CCA.speciesById = function (id) {
  for (var i = 0; i < CCA.SPECIES.length; i++) {
    if (CCA.SPECIES[i].id === id) return CCA.SPECIES[i];
  }
  return CCA.SPECIES[0];
};

// Roll the species that bites. `luck` (from bait and lure upgrades) inflates
// the weight of rarer fish; zone still gates what can appear at all, so a
// legendary never turns up in the shallows no matter how good the bait is.
CCA.rollSpecies = function (rng, zoneId, luck) {
  var zoneIndex = zoneId === 'shallows' ? 0 : (zoneId === 'garden' ? 1 : 2);
  var rarityBoost = { common: 1, uncommon: 1 + luck * 0.4, rare: 1 + luck * 0.9,
                      epic: 1 + luck * 1.4, legendary: 1 + luck * 2.0 };
  var entries = [];
  for (var i = 0; i < CCA.SPECIES.length; i++) {
    var sp = CCA.SPECIES[i];
    var w = sp.zones[zoneIndex] * rarityBoost[sp.rarity];
    if (w > 0) entries.push({ item: sp, weight: w });
  }
  return rng.weighted(entries);
};

// A landed fish: weight rolled inside the species band (skewed small, so a
// near-maximum fish feels special), value from weight and price, a small
// chance of a shiny worth triple, and a "trophy" flag for the top decile.
CCA.rollCatch = function (rng, species, lureLevel) {
  var t = Math.pow(rng.next(), 1.35);
  var kg = species.kg[0] + t * (species.kg[1] - species.kg[0]);
  var shiny = rng.chance(0.04 + lureLevel * 0.012);
  var value = Math.max(4, Math.round(kg * species.pricePerKg * (shiny ? 3 : 1)));
  return {
    speciesId: species.id,
    name: species.name,
    rarity: species.rarity,
    kg: kg,
    value: value,
    shiny: shiny,
    trophy: t > 0.88
  };
};

// ---- the market stall ------------------------------------------------------
// Four upgrade tracks, five levels each. Every level is felt in the hands:
// the rod reels faster, the line forgives a heavier thumb, bait brings bites
// sooner, and the lure draws rarer, shinier fish.
CCA.SHOP = [
  { id: 'rod', name: 'Bamboo Rod', icon: 'rod', maxLevel: 5,
    blurb: 'Reel fish in faster',
    prices: [90, 180, 320, 520, 800],
    levelNames: ['Driftwood', 'Bamboo', 'Split Cane', 'Carbon', 'Tournament', 'Golden Rod'] },
  { id: 'line', name: 'Braided Line', icon: 'line', maxLevel: 5,
    blurb: 'Tension rises slower — fewer snaps',
    prices: [80, 160, 300, 500, 780],
    levelNames: ['Twine', 'Nylon', 'Mono', 'Braided', 'Spectra', 'Spider Silk'] },
  { id: 'bait', name: 'Fresh Bait', icon: 'bait', maxLevel: 5,
    blurb: 'Fish bite sooner and keener',
    prices: [70, 150, 280, 460, 720],
    levelNames: ['Bread Crumb', 'Shrimp', 'Squid', 'Live Crab', 'Royal Roe', 'Moon Shrimp'] },
  { id: 'lure', name: 'Shiny Lure', icon: 'lure', maxLevel: 5,
    blurb: 'Rarer fish, more shinies',
    prices: [110, 220, 400, 640, 950],
    levelNames: ['Tin Spoon', 'Brass Minnow', 'Pearl Jig', 'Holo Squid', 'Prism Popper', 'Sun Lure'] }
];

CCA.shopItem = function (id) {
  for (var i = 0; i < CCA.SHOP.length; i++) {
    if (CCA.SHOP[i].id === id) return CCA.SHOP[i];
  }
  return null;
};

// ---- daily quests ----------------------------------------------------------
// Three small goals pinned to the stall board. Each pays a coin bonus the
// moment it completes, announced with a banner and a jingle.
CCA.QUESTS = [
  { id: 'five', text: 'Land 5 fish', target: 5, reward: 120,
    progress: function (day) { return day.caught; } },
  { id: 'rare', text: 'Land a Rare or better', target: 1, reward: 150,
    progress: function (day) { return day.bestRarityRank >= 3 ? 1 : 0; } },
  { id: 'worth', text: 'Day worth 900 coins', target: 900, reward: 200,
    progress: function (day) { return day.worth; } }
];

CCA.RARITY_RANK = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 };
