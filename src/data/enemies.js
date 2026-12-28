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

// Most biters in one wave (user's rule, D44)
export const MAX_WAVE_BITERS = 50;

// Biggest wave for this many sites cleared:
// 1 -> 1, 3 -> 9, 5 -> 25, 8+ -> 50.
// A wave sets off only when the pool can buy
// a full one, and costs 4 pollution per biter.
export const maxWaveSize = (sitesCleared) =>
  Math.min(MAX_WAVE_BITERS, sitesCleared ** 2);
