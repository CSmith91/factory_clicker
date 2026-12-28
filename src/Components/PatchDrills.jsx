import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import Inserters from './Inserters';
import {
    DRILL_TYPES, drillGroup, drillCap, totalDrills, drillStatus, isBurnerDrill,
    addDrill, removeDrill, loadDrill,
} from '../app/features/drills/drillsThunks';
import { patchKey } from '../app/features/inserters/locations';
import { FUELS, showAmount, loadedFuel, slotTakenAlert } from '../app/features/machines/common';
import { BUFFER_PER_MACHINE } from '../data/sites';
import DamageNote from './DamageNote';
import { Stepper, SlotRow } from './MachineControls';

const sameList = (a, b) => a.join() === b.join();

// Drills on one ore patch (Phase 7a) and the inserters that feed them.
const PatchDrills = ({ ore }) => {
    const unlocked = useSelector(state => DRILL_TYPES.filter(t => state.ingredients[t]?.unlocked), sameList);
    const cap = useSelector(state => drillCap(state, ore));
    const total = useSelector(state => totalDrills(state, ore));
    if (unlocked.length === 0) return null;

    return (
        <div className="panel-section">
            <p className="panel-label">Drills: {total} / {cap} <span className="muted">(1 per 1,000 ore left)</span></p>
            {unlocked.map(type => <DrillRow key={type} ore={ore} type={type} />)}
            <Inserters loc={patchKey(ore)} />
        </div>
    );
};

const DrillRow = ({ ore, type }) => {
    const g = useSelector(state => drillGroup(state, ore, type));
    const idle = useSelector(state => state.ingredients[type]?.idleCount || 0);
    const glow = useSelector(state => drillStatus(state, ore, type));
    const fuels = useSelector(state => FUELS.filter(f => state.ores[f]?.unlocked ?? state.ingredients[f]?.unlocked), sameList);
    const limit = g.machines * BUFFER_PER_MACHINE;

    return (
        <div>
            <div className="control-row">
                {/* The old game's glow: green mining, amber bank full, flashing red fuel needed or patch empty */}
                <div className={`machineOnSite small ${glow}`}>
                    <img src={getImage(type)} alt={type} title={type} className="row-icon" />
                </div>
                <Stepper
                    minusLabel={`Remove ${type} from ${ore}`}
                    plusLabel={`Add ${type} to ${ore}`}
                    minusAction={() => removeDrill(ore, type)}
                    plusAction={() => addDrill(ore, type)}
                >
                    {g.machines} <span className="muted">({idle} idle)</span>
                </Stepper>
            </div>
            <DamageNote loc={`patch:${ore}`} type={type} placed={g.machines} />
            {isBurnerDrill(type) && g.machines > 0 && fuels.map(fuelName => {
                const occupant = loadedFuel(g.fuel);
                return (
                    <SlotRow key={fuelName} item={fuelName} amount={showAmount(g.fuel[fuelName])} limit={limit}
                        addAction={() => loadDrill(ore, type, fuelName)}
                        // single fuel slot (D21): another fuel waits until this one burns out
                        disabled={Boolean(occupant) && occupant !== fuelName}
                        disabledTitle={occupant ? slotTakenAlert(occupant) : undefined} />
                );
            })}
        </div>
    );
};

export default PatchDrills;
