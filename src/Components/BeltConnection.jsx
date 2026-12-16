import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { getImage } from './Images/images';
import { Stepper } from './MachineControls';
import {
    BELT_TYPES, beltSpeed, beltRate, beltTarget, attachBeltLane, detachBeltLane,
} from '../app/features/belts/beltsThunks';

const sameList = (a, b) => a.join() === b.join();
const perSecond = (n) => `${Number(n.toFixed(3))}/s`;

// A patch's or site's belt connection (stage 8.8, Q8.15): Belt Lanes from the idle pool
// carry its bank to the inventory. Lanes stack, so each one adds its belt's speed.
// One row per Belt Lane type that is unlocked (or already attached here).
const BeltConnection = ({ loc }) => {
    const dispatch = useDispatch();
    const types = useSelector(state => BELT_TYPES.filter(type =>
        state.ingredients[type]?.unlocked || (state.attachments[loc]?.[type] || 0) > 0), sameList);
    const allowed = useSelector(state => beltTarget(state, loc));
    const rate = useSelector(state => beltRate(state, loc));
    const counts = useSelector(state => types.map(type => state.attachments[loc]?.[type] || 0), sameList);
    const idle = useSelector(state => types.map(type => state.ingredients[type]?.idleCount || 0), sameList);

    if (types.length === 0 || (!allowed && rate === 0)) return null;

    return (
        <div className="panel-section">
            <p className="panel-label">
                Belt connection <span className="muted">({rate > 0 ? `${perSecond(rate)} to the inventory` : 'none'})</span>
            </p>
            {types.map((type, i) => (
                <div className="control-row" key={type}>
                    <div className={`machineOnSite small ${counts[i] > 0 ? 'active' : ''}`}>
                        <img src={getImage(type)} alt={type} title={`${type}: ${perSecond(beltSpeed(type))} each`} className="row-icon" />
                    </div>
                    <Stepper
                        minusLabel={`Remove ${type} from ${loc}`}
                        plusLabel={`Add ${type} to ${loc}`}
                        onMinus={() => dispatch(detachBeltLane(loc, type))}
                        onPlus={() => dispatch(attachBeltLane(loc, type))}
                    >
                        {counts[i]} <span className="muted">({idle[i]} idle)</span>
                    </Stepper>
                </div>
            ))}
        </div>
    );
};

export default BeltConnection;
