// =====================================================================
// DAY AND NIGHT (Phase 8 stage 8.10, D26, Q8.17)
// Every day/night number lives here (D25 proposal accepted 2026-12-16).
// =====================================================================

// One day = 10 minutes (D26). Times are fractions of the day;
// 0 = start of full daylight (where a new game starts).
export const DAY_LENGTH_SECONDS = 600;

// Factorio's split (Q8.17a): day 50%, dusk 20%, night 10%, dawn 20%.
export const DUSK_START  = 0.5;   // starts to darken
export const NIGHT_START = 0.7;   // fully dark
export const DAWN_START  = 0.8;   // starts to lighten; full day again at 1 (= 0)

// How dark 'darkest' is outside the light (Q8.17b): 0 = none, 1 = black.
export const DARKEST = 0.95;

// The light around the mouse, focus or last tap, in px (D26, Q8.17c;
// 100 since 2026-12-16, user's choice).
export const LIGHT_RADIUS_PX = 100;

// 'Softer nights' (Q8.17d): never darker than this.
export const SOFT_NIGHT_MAX = 0.5;
