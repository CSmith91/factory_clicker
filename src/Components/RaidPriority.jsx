import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { raisePriority } from '../app/features/raid/raidSlice';
import { raidPriority } from '../app/features/raid/raid';

// =====================================================================
// RAID TARGET ORDER (D57 step 4): which group the gun shoots first. Shown on a nest tile and
// in the raid panel; changeable at any time, kept between raids (raid.priority).
// =====================================================================

export const GROUP_LABELS = { units: 'Biters', worms: 'Worms', nests: 'Nests' };
const GROUP_TITLES = { units: 'Biters and spitters', worms: 'Worms', nests: 'Nests' };

const RaidPriority = () => {
    const dispatch = useDispatch();
    const priority = useSelector(raidPriority);
    return (
        <div className="raid-priority" title="The gun shoots the first group with anything alive, the weakest first.">
            <span className="muted">Shoot first:</span>
            <ol aria-label="Raid target order">
                {priority.map((group, i) => (
                    <li key={group}>
                        <span title={GROUP_TITLES[group]}><span className="muted">{i + 1}.</span> {GROUP_LABELS[group]}</span>
                        {i > 0 && (
                            <button className="repair-button raid-priority-up" aria-label={`Shoot ${GROUP_LABELS[group].toLowerCase()} earlier`}
                                title={`Shoot ${GROUP_TITLES[group].toLowerCase()} before ${GROUP_TITLES[priority[i - 1]].toLowerCase()}`}
                                onClick={() => dispatch(raisePriority(group))}>Up</button>
                        )}
                    </li>
                ))}
            </ol>
        </div>
    );
};

export default RaidPriority;
