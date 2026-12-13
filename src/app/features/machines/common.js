// =====================================================================
// SHARED MACHINE HELPERS (Phases 6-7)
// Used by furnace sites, patch drills and inserters, so fuel works the
// same way everywhere.
// =====================================================================
import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';

export const defOf = (name) => ORE_DEFS[name] || INGREDIENT_DEFS[name];

// Fuels are every item with a fuelValue, in data order (Wood, then Coal), as the old game found them.
export const FUELS = Object.keys({ ...ORE_DEFS, ...INGREDIENT_DEFS }).filter(name => defOf(name).fuelValue);

// The fuel a burner uses next: the first loaded fuel, in data order (as the old payout and deductFuel did).
export const fuelToBurn = (fuel) => FUELS.find(name => (fuel[name] || 0) > 0);

// Avoid floating-point dust (0.1 + 0.2 style) building up in part-burnt fuel amounts.
export const tidy = (n) => Math.round(n * 1e9) / 1e9;

// For display: at most 3 decimals, no trailing zeros (0.965, 3.5, 10).
export const showAmount = (n) => Number((n || 0).toFixed(3));
