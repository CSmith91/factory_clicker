import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toggleDebug, togglePause, setSpeed } from '../app/features/debug/debugSlice'
import { simulateTick } from '../app/engine/simulateTick';
import { DEBUG_SPEEDS } from '../app/engine/constants';
import { wipeSave } from '../app/persistence';

const Debug = () => {
    const dispatch = useDispatch();
    const debug = useSelector(state => state.debug.debug);
    const paused = useSelector(state => state.debug.paused);
    const speed = useSelector(state => state.debug.speed);
    const tickCount = useSelector(state => state.game.tickCount);

    const handleWipe = () => {
        if (window.confirm('Delete the saved game and restart from scratch?')) {
            wipeSave();
        }
    };

    return (
        <>
            <button onClick={() => dispatch(toggleDebug())}>
                {debug ? "Hide" : "Debug"}
            </button>
            <button onClick={handleWipe}>
                Wipe save
            </button>

            {/* Game loop controls (Phase 3) */}
            <p>Tick: {tickCount}</p>
            <button onClick={() => dispatch(togglePause())}>
                {paused ? "Resume" : "Pause"}
            </button>
            <button onClick={() => dispatch(simulateTick())} title="Advance exactly one tick (50 ms)">
                Step
            </button>
            {DEBUG_SPEEDS.map(s => (
                <button
                    key={s}
                    onClick={() => dispatch(setSpeed(s))}
                    style={{ fontWeight: speed === s ? 'bold' : 'normal' }}
                >
                    {s}×
                </button>
            ))}
        </>
    );
};

export default Debug;
