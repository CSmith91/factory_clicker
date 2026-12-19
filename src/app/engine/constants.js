// =====================================================================
// ENGINE CONSTANTS (decision D14)
// =====================================================================

// The simulation runs at a fixed rate. Every duration in the game is converted into whole ticks.
// 20/s means 1 tick = 50 ms. All current data times (0.25 s, 0.5 s, 3.2 s, 16 s...) are exact multiples.
export const TICKS_PER_SECOND = 20;
export const TICK_MS = 1000 / TICKS_PER_SECOND;

// NO catch-up (D34, 2026-12-19): the player must be present, because enemies will attack.
// The game pauses while the tab is hidden, and time away is never simulated (no idle-tab
// catch-up, no offline progress). This small cap only absorbs ordinary hiccups while
// playing (a slow frame, a late timer): a gap longer than this is not made up.
export const MAX_FRAME_GAP_MS = 1000;   // 1 second of real time

// Most ticks run in a single frame (a safety limit, mainly for the debug speeds).
export const MAX_TICKS_PER_FRAME = 1000;

// Debug speed multipliers available in the Debug panel
export const DEBUG_SPEEDS = [1, 10, 100];

// Convert a duration in seconds into whole ticks, rounding UP so nothing finishes early.
// The small epsilon stops floating-point noise (e.g. 3.2 * 20 = 64.00000000000001) adding a tick.
export const secondsToTicks = (seconds) => Math.max(1, Math.ceil(seconds * TICKS_PER_SECOND - 1e-9));
