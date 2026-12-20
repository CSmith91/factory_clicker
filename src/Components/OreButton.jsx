import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { startMining } from '../app/features/patches/patchesThunks';
import { TICK_MS } from '../app/engine/constants';
import { fillFraction } from './progress';
import { useGuideMark } from './Guide';

const OreButton = ({ oreName }) => {
    const dispatch = useDispatch();
    const mark = useGuideMark();   // the beginner's guide outlines the button it is about (D39)
    // Mining progress lives in state and is advanced by the game loop (Phase 3). No timer here.
    const job = useSelector(state => state.patches.mining[oreName]);
    const toolName = oreName === 'Wood' ? 'Axe' : 'Pickaxe';
    const toolBroken = useSelector(state => state.tools[toolName].durability <= 0);

    const isMining = Boolean(job);
    const progress = isMining ? fillFraction(job.ticksDone, job.ticksNeeded) : 0;

    return (
        <div style={{ margin: '10px', position: 'relative' }}>
            <button
                onClick={() => dispatch(startMining(oreName))}
                // A broken tool makes the button inert: no press, no colour change, no wipe.
                // The tooltip says why, instead of a warning after a mine that was never going to work.
                className={`mine-button ${toolBroken && !isMining ? 'inert' : ''} ${mark(`mine:${oreName}`)}`}
                disabled={isMining || toolBroken}
                title={toolBroken ? `Your ${toolName} is broken. Repair it to mine ${oreName}.` : undefined}
                // The fill is drawn from the progress in state (0% → 100%). The short transition
                // smooths the 50 ms steps between ticks so the bar glides instead of jumping.
                style={isMining ? {
                    backgroundPosition: `0 ${progress * 100}%`,
                    transition: `background-position ${TICK_MS}ms linear`,
                } : undefined}
            >
                {/* D7: once the trees are cleared, Wood comes back as "Find Wood" */}
                {oreName === 'Wood' ? 'Find Wood' : `Get ${oreName}`}
            </button>
        </div>
    );
};

export default OreButton;
