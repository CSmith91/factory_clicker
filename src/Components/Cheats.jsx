import React from "react";
import { useSelector, useDispatch } from 'react-redux';
import { getImage } from './Images/images';
import { cheatAdd } from '../app/features/research/researchThunks';

// Test Mode cheat grid (ported from pre-redux/Components/TestMode.jsx in Phase 5):
// click an item to add 50 of it. Only rendered when testMode or speedMode is on (src/config.js).
const Cheats = () => {
    const dispatch = useDispatch();
    const names = useSelector(state => [...Object.keys(state.ores), ...Object.keys(state.ingredients)], namesEqual);

    return (
        <>
            <h2>Test Mode</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(50px, 3fr))', gap: '5px', alignContent: 'center' }}>
                {names.map(name => (
                    <button key={name} onClick={() => dispatch(cheatAdd(name))} style={{ padding: '10px', fontSize: '16px', margin: '5px' }}>
                        <img src={getImage(name)} alt={`Add 50 ${name}`} style={{ width: '32px', height: 'auto' }} />
                    </button>
                ))}
            </div>
        </>
    );
};

// The list of item names never changes during play, so skip re-renders when it's the same
const namesEqual = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);

export default Cheats;
