import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { startMining } from '../app/features/patches/patchesThunks';
import { TICK_MS } from '../app/engine/constants';

const OreButton = ({ oreName }) => {
    const dispatch = useDispatch();
    // Mining progress lives in state and is advanced by the game loop (Phase 3). No timer here.
    const job = useSelector(state => state.patches.mining[oreName]);

    const isMining = Boolean(job);
    const progress = isMining ? Math.min(1, job.ticksDone / job.ticksNeeded) : 0;

    return (
        <div style={{ margin: '10px', position: 'relative' }}>
            <button
                onClick={() => dispatch(startMining(oreName))}
                className="mine-button"
                disabled={isMining}
                // The fill is drawn from the progress in state (0% → 100%). The short transition
                // smooths the 50 ms steps between ticks so the bar glides instead of jumping.
                style={isMining ? {
                    backgroundPosition: `0 ${progress * 100}%`,
                    transition: `background-position ${TICK_MS}ms linear`,
                } : undefined}
            >
                Get {oreName}
            </button>
        </div>
    );
};

export default OreButton;
