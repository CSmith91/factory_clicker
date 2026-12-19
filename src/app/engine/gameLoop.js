// =====================================================================
// THE GAME LOOP: a fixed-timestep accumulator
//
// Each time frame() is called, it measures how much real time has passed,
// adds it to an "accumulator", and converts the accumulator into whole
// 50 ms ticks. Leftover time (less than one tick) carries over to the next frame.
// So a late or uneven frame() still advances the right number of ticks, up to
// MAX_FRAME_GAP_MS. Longer gaps are NOT caught up (D34: the player must be
// present). reset() drops the clock and any backlog, e.g. when the tab returns.
//
// This file has no React and no Redux in it. The clock (`now`) and the work
// (`runTicks`) are passed in, so it can be tested with a fake clock.
// =====================================================================

import { TICK_MS, MAX_FRAME_GAP_MS, MAX_TICKS_PER_FRAME } from './constants';

export const createGameLoop = ({
    runTicks,                        // (n) => void : advance the game n ticks
    isPaused = () => false,
    getSpeed = () => 1,              // debug speed multiplier
    now = () => performance.now(),   // monotonic clock, in ms
    tickMs = TICK_MS,
    maxGapMs = MAX_FRAME_GAP_MS,
    maxTicksPerFrame = MAX_TICKS_PER_FRAME,
}) => {
    let last = now();
    let accumulator = 0;

    const frame = () => {
        const t = now();
        const elapsed = Math.min(t - last, maxGapMs);   // a long gap is not caught up (D34)
        last = t;

        if (isPaused()) {
            accumulator = 0;          // don't bank up time while paused
            return 0;
        }

        // The backlog never exceeds one capped gap (at the current speed), so a slow machine can't fall ever further behind
        const speed = getSpeed();
        accumulator = Math.min(accumulator + elapsed * speed, maxGapMs * speed);
        // Run at most maxTicksPerFrame now; any remaining backlog stays in the accumulator for the next frames
        const ticks = Math.min(Math.floor(accumulator / tickMs), maxTicksPerFrame);
        accumulator -= ticks * tickMs;

        if (ticks > 0) {
            runTicks(ticks);
        }
        return ticks;
    };

    // Forget the time since the last frame and any backlog (the tab came back: D34).
    const reset = () => {
        last = now();
        accumulator = 0;
    };

    return { frame, reset };
};
