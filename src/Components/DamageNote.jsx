import React from 'react';
import { useSelector } from 'react-redux';
import { damagedAt, maxHealthOf } from '../app/features/health/health';

const sameList = (a, b) => a.join() === b.join();

// Damaged units of one type at one place (stage 11.6a, D48): "2 damaged" and a thin bar for
// the most damaged one, red as it falls. Nothing at all while every unit is at full health.
// The title lists each damaged unit's health. Damage never slows a machine (D48).
const DamageNote = ({ loc, type, placed }) => {
    const hps = useSelector(state => damagedAt(state, loc, type, placed), sameList);
    if (hps.length === 0) return null;
    const max = maxHealthOf(type);
    const worst = hps[0] / max;
    const level = worst > 0.5 ? 'good' : worst > 0.2 ? 'worn' : 'bad';
    const title = `${type}: ${hps.map(hp => `${Math.ceil(hp)} / ${max}`).join(', ')} health`;
    return (
        <div className="damage-note" title={title} role="status" aria-label={`${hps.length} damaged ${type}`}>
            <span>{hps.length} damaged</span>
            <div className={`condition-bar condition-${level}`} aria-hidden="true">
                <div style={{ width: `${worst * 100}%` }} />
            </div>
        </div>
    );
};

export default DamageNote;
