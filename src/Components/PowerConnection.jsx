import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import { Stepper } from './MachineControls';
import { attachPoleLane, detachPoleLane, attachedCount, POLE_LANE_ITEM } from '../app/features/attachments/attachmentsThunks';
import { isPowered, hasElectricMachines, needsPowerConnection } from '../app/features/power/consumers';
import { selectPoleLanesNeeded } from '../app/selectors';

// A patch's or site's power connection (stage 8.7): Pole Lanes from the idle pool.
// Shown once Pole Lanes are unlocked (or one is attached), and only where power is wanted
// (needsPowerConnection, 2026-12-28): always on Assembler, Lab and Electric Furnace sites;
// elsewhere once an electric inserter or drill is added, or while a Pole Lane is attached.
// Electric machines here only run while it is connected; the note says so when they are waiting.
const PowerConnection = ({ loc }) => {
    const attached = useSelector(state => attachedCount(state, loc, POLE_LANE_ITEM));
    const needed = useSelector(state => selectPoleLanesNeeded(state, loc));
    const idle = useSelector(state => state.ingredients[POLE_LANE_ITEM]?.idleCount || 0);
    const unlocked = useSelector(state => Boolean(state.ingredients[POLE_LANE_ITEM]?.unlocked));
    const powered = useSelector(state => isPowered(state, loc));
    const waiting = useSelector(state => hasElectricMachines(state, loc) && !isPowered(state, loc));
    const wanted = useSelector(state => needsPowerConnection(state, loc));

    if (!unlocked && attached === 0) {
        return waiting ? <p className="muted">No power: electric machines here need a Pole Lane.</p> : null;
    }
    if (!wanted) return null;   // nothing here uses power: no box

    return (
        <div className="panel-section">
            <p className="panel-label">Power connection</p>
            <div className="control-row">
                <div className={`machineOnSite small ${powered ? 'active' : ''}`}>
                    <img src={getImage(POLE_LANE_ITEM)} alt={POLE_LANE_ITEM} title={POLE_LANE_ITEM} className="row-icon" />
                </div>
                <Stepper
                    minusLabel={`Remove ${POLE_LANE_ITEM} from ${loc}`}
                    plusLabel={`Add ${POLE_LANE_ITEM} to ${loc}`}
                    minusAction={() => detachPoleLane(loc)}
                    plusAction={() => attachPoleLane(loc)}
                >
                    {attached} / {needed} <span className="muted">({idle} idle)</span>
                </Stepper>
            </div>
            {waiting && <p className="muted">No power: attach a Pole Lane to run the electric machines here.</p>}
        </div>
    );
};

export default PowerConnection;
