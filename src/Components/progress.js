// How full to draw a tick-driven progress fill (mining, tree-clearing, the craft queue).
//
// A job finishes on the same tick its ticksDone reaches ticksNeeded, so the UI never
// renders that last value: drawing ticksDone / ticksNeeded would stop at (n-1)/n
// (95% for 20 ticks, 80% for 5). Instead each render aims one tick AHEAD and the
// TICK_MS transition glides there, so the fill reaches 100% exactly as the job completes.
export const fillFraction = (ticksDone, ticksNeeded) => Math.min(1, (ticksDone + 1) / ticksNeeded);
