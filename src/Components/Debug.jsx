import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toggleDebug } from '../app/features/debug/debugSlice'
import { wipeSave } from '../app/persistence';

const Debug = () => {
    const dispatch = useDispatch();
    const debug = useSelector(state => state.debug.debug);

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
        </>
    );
};

export default Debug;
