// React wrapper around the game loop: starts it when the app mounts, stops it on unmount.
// This is the ONLY game timer in the codebase (alerts and autosave keep their own timers,
// but they are UI and saving, not game simulation).

import { useEffect } from 'react';
import { useDispatch, useStore } from 'react-redux';
import { createGameLoop } from './gameLoop';
import { simulateTicks } from './simulateTick';
import { TICK_MS } from './constants';

export const useGameLoop = () => {
    const dispatch = useDispatch();
    const store = useStore();

    useEffect(() => {
        const loop = createGameLoop({
            runTicks: (n) => dispatch(simulateTicks(n)),
            isPaused: () => store.getState().debug.paused,
            getSpeed: () => store.getState().debug.speed,
        });

        // Call frame() about once per tick. The accumulator inside the loop works out how many
        // ticks are actually due, so a late or throttled call still advances the right amount.
        const interval = setInterval(loop.frame, TICK_MS);

        // When a background tab becomes visible again, catch up straight away (capped, D14)
        const onVisible = () => { if (!document.hidden) loop.frame(); };
        document.addEventListener('visibilitychange', onVisible);

        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [dispatch, store]);
};
