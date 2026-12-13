// =====================================================================
// ENGINE CONSTANTS (decision D14)
// =====================================================================

// The simulation runs at a fixed rate. Every duration in the game is converted into whole ticks.
// 20/s means 1 tick = 50 ms. All current data times (0.25 s, 0.5 s, 3.2 s, 16 s...) are exact multiples.
export const TICKS_PER_SECOND = 20;
export const TICK_MS = 1000 / TICKS_PER_SECOND;

// When a background tab comes back, missed ticks are caught up, but only up to this much real time.
// Anything beyond the cap is skipped. (Full offline progress for a *closed* tab is Phase 11.)
export const MAX_CATCH_UP_MS = 10 * 60 * 1000;   // 10 minutes

// Most ticks run in a single frame. A big catch-up (e.g. 12,000 ticks after 10 minutes in the background)
// is spread over several frames instead of freezing the page: the game visibly fast-forwards.
export const MAX_TICKS_PER_FRAME = 1000;

// Debug speed multipliers available in the Debug panel
export const DEBUG_SPEEDS = [1, 10, 100];

// Convert a duration in seconds into whole ticks, rounding UP so nothing finishes early.
// The small epsilon stops floating-point noise (e.g. 3.2 * 20 = 64.00000000000001) adding a tick.
export const secondsToTicks = (seconds) => Math.max(1, Math.ceil(seconds * TICKS_PER_SECOND - 1e-9));
