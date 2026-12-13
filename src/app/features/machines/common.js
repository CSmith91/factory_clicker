// =====================================================================
// SHARED MACHINE HELPERS (Phases 6-7)
// Used by furnace sites, patch drills and inserters, so fuel works the
// same way everywhere.
// =====================================================================
import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';

export const defOf = (name) => ORE_DEFS[name] || INGREDIENT_DEFS[name];

// Fuels are every item with a fuelValue, in data order (Wood, then Coal), as the old game found them.
export const FUELS = Object.keys({ ...ORE_DEFS, ...INGREDIENT_DEFS }).filter(name => defOf(name).fuelValue);

// Best fuel first (highest fuelValue: Coal 4, then Wood 2). Inserters choose fuel in this order (D21).
export const FUELS_BEST_FIRST = [...FUELS].sort((a, b) => defOf(b).fuelValue - defOf(a).fuelValue);

// SINGLE FUEL SLOT (D21): a machine holds one fuel type at a time. This is the fuel in the
// slot, or undefined if it is empty. Another fuel can only go in once this one burns out.
export const loadedFuel = (fuel) => FUELS.find(name => (fuel[name] || 0) > 0);

// The fuel a burner uses next. With a single slot there is only ever one; older saves
// that still hold two burn them one after the other, in data order (as the old payout did).
export const fuelToBurn = loadedFuel;

// The alert when the slot holds another fuel.
export const slotTakenAlert = (occupant) => `This machine is burning ${occupant}. Add more ${occupant}, or wait for it to burn out.`;

// Avoid floating-point dust (0.1 + 0.2 style) building up in part-burnt fuel amounts.
export const tidy = (n) => Math.round(n * 1e9) / 1e9;

// For display: at most 3 decimals, no trailing zeros (0.965, 3.5, 10).
export const showAmount = (n) => Number((n || 0).toFixed(3));
