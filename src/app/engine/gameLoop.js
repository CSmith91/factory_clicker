// =====================================================================
// THE GAME LOOP: a fixed-timestep accumulator
//
// Each time frame() is called, it measures how much real time has passed,
// adds it to an "accumulator", and converts the accumulator into whole
// 50 ms ticks. Leftover time (less than one tick) carries over to the next frame.
// So it doesn't matter how often frame() is called (every 50 ms, once a second
// in a throttled background tab, or after a 5-minute gap): the game always
// advances by the right number of ticks.
//
// This file has no React and no Redux in it. The clock (`now`) and the work
// (`runTicks`) are passed in, so it can be tested with a fake clock.
// =====================================================================

import { TICK_MS, MAX_CATCH_UP_MS, MAX_TICKS_PER_FRAME } from './constants';

export const createGameLoop = ({
    runTicks,                        // (n) => void : advance the game n ticks
    isPaused = () => false,
    getSpeed = () => 1,              // debug speed multiplier
    now = () => performance.now(),   // monotonic clock, in ms
    tickMs = TICK_MS,
    maxCatchUpMs = MAX_CATCH_UP_MS,
    maxTicksPerFrame = MAX_TICKS_PER_FRAME,
}) => {
    let last = now();
    let accumulator = 0;

    const frame = () => {
        const t = now();
        const elapsed = Math.min(t - last, maxCatchUpMs);   // cap: a tab hidden for a day only catches up 10 minutes
        last = t;

        if (isPaused()) {
            accumulator = 0;          // don't bank up time while paused
            return 0;
        }

        // Total backlog can never exceed the catch-up cap (protects against a slow machine falling ever further behind)
        accumulator = Math.min(accumulator + elapsed * getSpeed(), maxCatchUpMs);
        // Run at most maxTicksPerFrame now; any remaining backlog stays in the accumulator for the next frames
        const ticks = Math.min(Math.floor(accumulator / tickMs), maxTicksPerFrame);
        accumulator -= ticks * tickMs;

        if (ticks > 0) {
            runTicks(ticks);
        }
        return ticks;
    };

    return { frame };
};
