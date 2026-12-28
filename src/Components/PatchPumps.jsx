import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import { pumpTypesFor, pumpCount, pumpRate, addPump, removePump } from '../app/features/pumps/pumpsThunks';
import DamageNote from './DamageNote';
import { Stepper } from './MachineControls';

const sameList = (a, b) => a.join() === b.join();

// Pumps on a fluid patch (Phase 8 stage 8.3). No fuel and no cap (Q8.10).
const PatchPumps = ({ fluid }) => {
    const unlocked = useSelector(state => pumpTypesFor(fluid).filter(t => state.ingredients[t]?.unlocked), sameList);
    if (unlocked.length === 0) return null;

    return (
        <div className="panel-section">
            <p className="panel-label">Pumps <span className="muted">(never runs out)</span></p>
            {unlocked.map(type => <PumpRow key={type} fluid={fluid} type={type} />)}
        </div>
    );
};

const PumpRow = ({ fluid, type }) => {
    const placed = useSelector(state => pumpCount(state, fluid, type));
    const idle = useSelector(state => state.ingredients[type]?.idleCount || 0);

    return (
        <div className="control-row">
            <div className={`machineOnSite small ${placed > 0 ? 'active' : ''}`}>
                <img src={getImage(type)} alt={type} title={`${type}: ${pumpRate(type, fluid)} ${fluid}/s each`} className="row-icon" />
            </div>
            <Stepper
                minusLabel={`Remove ${type} from ${fluid}`}
                plusLabel={`Add ${type} to ${fluid}`}
                minusAction={() => removePump(fluid, type)}
                plusAction={() => addPump(fluid, type)}
            >
                {placed} <span className="muted">({idle} idle)</span>
            </Stepper>
            <DamageNote loc={`patch:${fluid}`} type={type} placed={placed} />
        </div>
    );
};

export default PatchPumps;
