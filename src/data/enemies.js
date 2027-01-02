// The enemy (Phase 11, D40). Factorio's numbers.

// Evolution: 0 (not evolved) to 1, only rises.
// Each increase is multiplied by
// (1 - evolution), as in Factorio.

// Per second of game time
// (Factorio time_factor)
export const EVOLUTION_PER_SECOND = 0.000004;

// Per unit of pollution made
// (Factorio pollution_factor)
export const EVOLUTION_PER_POLLUTION = 0.0000009;

// Per enemy nest destroyed; worms
// don't count (Factorio destroy_factor).
// Used from stage 11.9.
export const EVOLUTION_PER_NEST = 0.002;

// Enemy units (Factorio stats). Evolution
// will choose bigger kinds later; for now
// every wave is small biters.
export const ENEMY_DEFS = {
  "Small Biter": {
    health: 15,
    regeneration: 0.6,     // health per second
    speed: 43.2,           // km/h
    pollutionToJoin: 4,    // pool cost per biter
    damage: 7,             // physical, per hit
    damageType: 'physical',
    attacksPerSecond: 1.71,
    range: 0.5,
    resistances: {},
  },
  "Small Spitter": {
    health: 10,
    regeneration: 0.6,     // health per second
    speed: 40,           // km/h
    pollutionToJoin: 4,    // pool cost per biter
    damage: 12,             // acid, per hit on contact
    damageType: 'acid',
    attacksPerSecond: 0.6,
    range: 13,
    // area of effect size: 1
    // acid puddle: {
    // lifetime 32 seconds, 7.2 dmg / second
    //}
    resistances: {},
  },
  // Bigger units (D53 step 5): Factorio 1.1.110
  // enemies.lua. Regeneration is its
  // healing_per_tick x 60.
  "Medium Biter": {
    health: 75,
    regeneration: 0.6,
    speed: 51.8,           // km/h
    pollutionToJoin: 20,
    damage: 15,
    damageType: 'physical',
    attacksPerSecond: 1.71,
    range: 1,
    resistances: {
      physical: { flat: 4, percent: 10 },
      explosion: { flat: 0, percent: 10 },
    },
  },
  "Big Biter": {
    health: 375,
    regeneration: 1.2,
    speed: 49.7,           // km/h
    pollutionToJoin: 80,
    damage: 30,
    damageType: 'physical',
    attacksPerSecond: 1.71,
    range: 1.5,
    resistances: {
      physical: { flat: 8, percent: 10 },
      explosion: { flat: 0, percent: 10 },
    },
  },
  "Behemoth Biter": {
    health: 3000,
    regeneration: 6,
    speed: 64.8,           // km/h
    pollutionToJoin: 400,
    damage: 90,
    damageType: 'physical',
    attacksPerSecond: 1.2,
    range: 1.5,
    resistances: {
      physical: { flat: 12, percent: 10 },
      explosion: { flat: 12, percent: 10 },
    },
  },
  "Medium Spitter": {
    health: 50,
    regeneration: 0.6,     // health per second
    speed: 35.6,           // km/h
    pollutionToJoin: 12,
    damage: 24,            // acid, per hit on contact
    damageType: 'acid',
    attacksPerSecond: 0.6,
    range: 14,
    // area of effect size: 1.25
    // acid puddle: {
    // lifetime 32 seconds, 28.8 dmg / second (acid),
    // on contact: movement/vehicle speed 50% for 2 seconds
    //}
    resistances: {
      explosion: { flat: 0, percent: 10 },
    },
  },
  "Big Spitter": {
    health: 200,
    regeneration: 0.6,     // health per second
    speed: 32.4,           // km/h
    pollutionToJoin: 30,
    damage: 36,            // acid, per hit on contact
    damageType: 'acid',
    attacksPerSecond: 0.6,
    range: 15,
    // area of effect size: 1.35
    // acid puddle: {
    // lifetime 32 seconds, 130 dmg / second (acid),
    // on contact: movement/vehicle speed 40% for 2 seconds
    //}
    resistances: {
      explosion: { flat: 0, percent: 15 },
    },
  },
  "Behemoth Spitter": {
    health: 1500,
    regeneration: 6,       // health per second
    speed: 32.4,           // km/h
    pollutionToJoin: 200,
    damage: 60,            // acid, per hit on contact
    damageType: 'acid',
    attacksPerSecond: 0.6,
    range: 16,
    // area of effect size: 1.75
    // acid puddle: {
    // lifetime 32 seconds, 360 dmg / second (acid),
    // on contact: movement/vehicle speed 30% for 2 seconds
    //}
    resistances: {
      explosion: { flat: 0, percent: 30 },
    },
  },
};

// Enemy nests (Factorio stats, D51). They
// guard the sites of rows 3+ (stage 11.9).
export const NEST_DEFS = {
  "Biter Nest": {
    health: [350, 3500],   // at evolution 0 and at
                           // max evolution (1); in
                           // proportion between (D51)
    regeneration: 1.2,     // health per second
    spawns: 'biterNest',   // its table in
                           // SPAWN_WEIGHTS: what
                           // it spawns by evolution
    maxUnits: 7,           // alive at once; starts
                           // full (user's number)
    spawnSeconds: [6, 2.5],// between biters, at
                           // evolution 0 and 1
    resistances: {
      physical: { flat: 2, percent: 15 },
      explosion: { flat: 5, percent: 15 },
      fire: { flat: 3, percent: 60 },
    },
  },
  "Spitter Nest": {
    health: [350, 3500],   // evolution 0 and 1 (D51)
    regeneration: 1.2,     // health per second
    spawns: 'spitterNest', // SPAWN_WEIGHTS table
    maxUnits: 7,
    spawnSeconds: [6, 2.5],
    resistances: {
      physical: { flat: 2, percent: 15 },
      explosion: { flat: 5, percent: 15 },
      fire: { flat: 3, percent: 60 },
    },
  },
};

// Worms (D57): Factorio 1.1.110 turrets.lua
// and spitter-projectiles.lua; attack speed
// from the wiki. One guards each nest; the
// biggest its row and the evolution at
// reveal allow. Killing one adds no
// evolution. Puddles and the slow are
// comments for now (OQ5: they may suit
// player vehicles later).
export const WORM_DEFS = {
  "Small Worm": {
    health: 200,
    regeneration: 0.6,     // health per second
    damage: 36,            // acid, per hit on contact
    damageType: 'acid',
    attacksPerSecond: 0.65,
    range: 25,
    firstRow: 3,           // D57: the biggest size
    evolution: 0,          // its row and evolution allow
    // area of effect size: 1.4
    // acid puddle: {
    // lifetime 32 seconds, 21.6 dmg / second (acid),
    // on contact: movement/vehicle speed 60% for 2 seconds
    //}
    resistances: {},
  },
  "Medium Worm": {
    health: 400,
    regeneration: 0.9,
    damage: 48,            // acid
    damageType: 'acid',
    attacksPerSecond: 0.65,
    range: 30,
    firstRow: 5,
    evolution: 0.3,
    // area of effect size: 1.55
    // acid puddle: {
    // lifetime 32 seconds, 57.6 dmg / second (acid),
    // on contact: movement/vehicle speed 50% for 2 seconds
    //}
    resistances: {
      physical: { flat: 5, percent: 0 },
      explosion: { flat: 5, percent: 15 },
      fire: { flat: 2, percent: 50 },
    },
  },
  "Big Worm": {
    health: 750,
    regeneration: 1.2,
    damage: 72,            // acid
    damageType: 'acid',
    attacksPerSecond: 0.65,
    range: 38,
    firstRow: 8,
    evolution: 0.5,
    // area of effect size: 1.75
    // acid puddle: {
    // lifetime 32 seconds, 259 dmg / second (acid),
    // on contact: movement/vehicle speed 40% for 2 seconds
    //}
    resistances: {
      physical: { flat: 10, percent: 0 },
      explosion: { flat: 10, percent: 30 },
      fire: { flat: 3, percent: 70 },
    },
  },
  "Behemoth Worm": {
    health: 750,
    regeneration: 1.2,
    damage: 96,            // acid
    damageType: 'acid',
    attacksPerSecond: 0.65,
    range: 48,
    firstRow: 11,
    evolution: 0.9,
    // area of effect size: 2
    // acid puddle: {
    // lifetime 32 seconds, 691 dmg / second (acid),
    // on contact: movement/vehicle speed 30% for 2 seconds
    //}
    resistances: {
      physical: { flat: 10, percent: 0 },
      explosion: { flat: 10, percent: 30 },
      fire: { flat: 3, percent: 70 },
    },
  },
};

// Nests guard every site from this row on
// (D40: site 7 onward)
export const NEST_FIRST_ROW = 3;

// Biter Nests on each site of a row
// (user's rule, D51): row 3 -> 1,
// row 4 -> 2, row 5 -> 3...
export const nestsForRow = (row) =>
  Math.max(0, row - NEST_FIRST_ROW + 1);

// Most worms guarding each nest (user's
// rule, D57); each may or may not have one
// (WORM_CHANCE).
export const WORMS_PER_NEST = 1;

// Chance each nest rolled for a site is a
// Spitter Nest (user's rule, D57): 0 until
// spitters appear in SPAWN_WEIGHTS (past
// evolution 0.25), then this.
export const SPITTER_NEST_CHANCE = 0.5;

// Worms can guard nests from this site on
// (user's rule, D57): sites 7 and 8, the
// first two infested, have nests only.
export const WORM_FIRST_SITE = 9;

// Chance a nest (from WORM_FIRST_SITE) has
// a worm, rolled when its row is found
// (user's choice, D57): 0.25 (Factorio 1.1's
// small-worm placement cap) + evolution,
// at most 1. Evolution 0 -> 25%, 0.5 -> 75%.
export const WORM_CHANCE_BASE = 0.25;
export const wormChance = (evolution) =>
  Math.min(1, WORM_CHANCE_BASE + evolution);

// The raid's default target order (user's
// rule, D57): the gun shoots the first group
// with anything alive, weakest first. 'units'
// are biters and spitters. The player can
// reorder it at any time (raid.priority).
export const RAID_PRIORITY = ['units', 'worms', 'nests'];

// Shortest time between two attack waves
// (user's rule, D40). Game seconds: paused
// or hidden time doesn't count.
export const ATTACK_COOLDOWN_SECONDS = 120;

// How long a swarm stays on a site or patch
// it has wiped out before it moves on
// (user's design, D48). Game seconds.
export const SWARM_LINGER_SECONDS = 60;

// How long a ghost badge (what a swarm
// destroyed) stays on a site or patch
// after its latest loss (user's design,
// D48). Game seconds: paused or hidden
// time doesn't count. Forever once bots
// exist (later).
export const GHOST_BADGE_SECONDS = 600;

// Pollution must reach the nests before
// biters gather (user's design, 2026-12-30):
// the pool has to pass this much, and only
// the pollution above it buys biters (4 each).
export const ATTACK_REACH_POLLUTION = 300;

// Most biters in one wave (user's rule, D44)
export const MAX_WAVE_BITERS = 50;

// Biters per evolution (user's design,
// 2026-12-30): a wave is 1 + evolution x this,
// rounded down, at most MAX_WAVE_BITERS.
export const WAVE_BITERS_PER_EVOLUTION = 100;

// 0 -> 1, 0.01 -> 2, 0.05 -> 6, 0.1 -> 11,
// 0.49+ -> 50. A wave sets off only when the
// pollution past ATTACK_REACH_POLLUTION can buy
// a full one, at 4 pollution per biter.
export const waveSize = (evolution) =>
  Math.min(MAX_WAVE_BITERS,
    1 + Math.floor(evolution * WAVE_BITERS_PER_EVOLUTION));

// Stone Wall layers (user's design, D53).
// Layer n holds FIRST + STEP x (n - 1):
// 100, 110, 120... filled inside out.
export const WALL_LAYER_FIRST = 100;
export const WALL_LAYER_STEP = 10;

// Range over this (+1 per extra complete
// layer) hits the base past 1 layer.
export const WALL_RANGE_FIRST = 12;

// A partial outer layer delays the
// approach by its share of this.
export const PARTIAL_WALL_DELAY_SECONDS = 0.5;

// Magazines the turret ammo slot holds
// per Gun Turret placed (Factorio's
// inserter limit for gun turrets).
export const TURRET_AMMO_PER_TURRET = 10;

// Game seconds a new swarm spends
// approaching (badge only, no alert)
// before it closes in (user's design, D53).
export const APPROACH_SECONDS = 10;

// Wave mix (D53 step 5): Factorio 1.1.110
// spawner result_units. [evolution, weight]
// points, straight lines between; flat before
// the first and after the last. A wave takes
// half its odds from each nest type.
export const SPAWN_WEIGHTS = {
  biterNest: {
    'Small Biter':    [[0, 0.3], [0.6, 0]],
    'Medium Biter':   [[0.2, 0], [0.6, 0.3], [0.7, 0.1]],
    'Big Biter':      [[0.5, 0], [1, 0.4]],
    'Behemoth Biter': [[0.9, 0], [1, 0.3]],
  },
  spitterNest: {
    'Small Biter':      [[0, 0.3], [0.35, 0]],
    'Small Spitter':    [[0.25, 0], [0.5, 0.3], [0.7, 0]],
    'Medium Spitter':   [[0.4, 0], [0.7, 0.3], [0.9, 0.1]],
    'Big Spitter':      [[0.5, 0], [1, 0.4]],
    'Behemoth Spitter': [[0.9, 0], [1, 0.3]],
  },
};
