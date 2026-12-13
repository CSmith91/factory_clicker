import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { getImage } from './Images/images';
import Inserters from './Inserters';
import {
    DRILL_TYPES, drillGroup, drillCap, totalDrills, drillStatus, isBurnerDrill,
    addDrill, removeDrill, loadDrill,
} from '../app/features/drills/drillsThunks';
import { patchKey } from '../app/features/inserters/locations';
import { FUELS, showAmount, loadedFuel } from '../app/features/machines/common';
import { BUFFER_PER_MACHINE } from '../data/sites';

const sameList = (a, b) => a.join() === b.join();

// Drills on one ore patch (Phase 7a) and the inserters that feed them.
const PatchDrills = ({ ore }) => {
    const unlocked = useSelector(state => DRILL_TYPES.filter(t => state.ingredients[t]?.unlocked), sameList);
    const cap = useSelector(state => drillCap(state, ore));
    const total = useSelector(state => totalDrills(state, ore));
    if (unlocked.length === 0) return null;

    return (
        <div>
            <p>Drills: {total} / {cap} (1 per 1,000 ore left)</p>
            {unlocked.map(type => <DrillRow key={type} ore={ore} type={type} />)}
            <Inserters loc={patchKey(ore)} />
        </div>
    );
};

const DrillRow = ({ ore, type }) => {
    const dispatch = useDispatch();
    const g = useSelector(state => drillGroup(state, ore, type));
    const idle = useSelector(state => state.ingredients[type]?.idleCount || 0);
    const glow = useSelector(state => drillStatus(state, ore, type));
    const fuels = useSelector(state => FUELS.filter(f => state.ores[f]?.unlocked ?? state.ingredients[f]?.unlocked), sameList);
    const limit = g.machines * BUFFER_PER_MACHINE;

    return (
        <div>
            <div className="site-row">
                {/* The old game's glow: green mining, amber bank full, flashing red fuel needed or patch empty */}
                <div className={`machineOnSite ${glow}`}>
                    <img src={getImage(type)} alt={type} style={{ width: '32px', height: '32px' }} />
                </div>
                <button aria-label={`Remove ${type} from ${ore}`} onClick={() => dispatch(removeDrill(ore, type))}>{'<'}</button>
                <span>{g.machines} ({idle} idle)</span>
                <button aria-label={`Add ${type} to ${ore}`} onClick={() => dispatch(addDrill(ore, type))}>{'>'}</button>
            </div>
            {isBurnerDrill(type) && g.machines > 0 && fuels.map(fuelName => (
                <div className="site-row" key={fuelName}>
                    <span>{fuelName}: {showAmount(g.fuel[fuelName])} / {limit}</span>
                    <button
                        onClick={() => dispatch(loadDrill(ore, type, fuelName))}
                        // single fuel slot (D21): another fuel waits until this one burns out
                        disabled={Boolean(loadedFuel(g.fuel)) && loadedFuel(g.fuel) !== fuelName}
                    >
                        Add {fuelName}
                    </button>
                </div>
            ))}
        </div>
    );
};

export default PatchDrills;
