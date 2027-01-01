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
  }
};

// Enemy nests (Factorio stats, D51). They
// guard the sites of rows 3+ (stage 11.9).
export const NEST_DEFS = {
  "Biter Nest": {
    health: [350, 3500],   // at evolution 0 and at
                           // max evolution (1); in
                           // proportion between (D51)
    regeneration: 1.2,     // health per second
    unit: 'Small Biter',   // what it spawns
    maxUnits: 7,           // alive at once; starts
                           // full (user's number)
    spawnSeconds: [6, 2.5],// between biters, at
                           // evolution 0 and 1
    resistances: {
      physical: { flat: 2, percent: 15 },
      explosion: { flat: 5, percent: 0 },
      fire: { flat: 3, percent: 60 },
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

// Shortest time between two attack waves
// (user's rule, D40). Game seconds: paused
// or hidden time doesn't count.
export const ATTACK_COOLDOWN_SECONDS = 60;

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
