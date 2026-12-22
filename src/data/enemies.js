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
