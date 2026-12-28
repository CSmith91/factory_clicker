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

// Per enemy nest (spawner) destroyed; worms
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
