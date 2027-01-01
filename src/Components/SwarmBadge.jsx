import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import { swarmsAt, swarmHealth, countsOf } from '../app/features/swarms/swarms';
import { describeEnemies } from '../app/features/pollution/waveMix';
import { hasStarted } from '../app/features/swarms/swarmsSlice';

// =====================================================================
// SWARM BADGE (stage 11.6b, D48): the biters attacking a site or patch, shown on it.
// One badge per swarm (each wave is its own swarm). The tile it sits on flashes red
// (useUnderAttack); under reduced motion the red stays steady instead.
// D53 step 4: until its first damage a swarm shows as "Swarm approaching" instead, and the
// tile doesn't flash: no alert until the attack starts (user's rule).
// D53 step 5: a swarm mixes enemy types; an attacking badge shows each type's icon and count.
// =====================================================================

const sameSwarms = (a, b) => a.length === b.length
    && a.every((s, i) => s.id === b[i].id && s.enemies.length === b[i].enemies.length && s.loc === b[i].loc
        && hasStarted(s) === hasStarted(b[i]));

export const useUnderAttack = (loc) =>
    useSelector(state => swarmsAt(state, loc).some(hasStarted)) ? 'under-attack' : '';

const SwarmBadge = ({ loc }) => {
    const swarms = useSelector(state => swarmsAt(state, loc), sameSwarms);
    if (swarms.length === 0) return null;
    return (
        <div className="swarm-badges">
            {swarms.map(swarm => {
                const counts = Object.entries(countsOf(swarm.enemies));
                const started = hasStarted(swarm);
                const label = `${describeEnemies(countsOf(swarm.enemies))} ${started ? 'attacking' : 'approaching'}`;
                return (
                    <span key={swarm.id} className={`swarm-badge ${started ? '' : 'approaching'}`} role="status" aria-label={label}
                        title={`${label} (total health ${Math.round(swarmHealth(swarm))})`}>
                        {started
                            ? counts.map(([type, n]) => (
                                <span key={type} className="swarm-badge-type"><img src={getImage(type)} alt="" title={type} /><span>{n}</span></span>
                            ))
                            : <><img src={getImage(counts[0][0])} alt="" /><span>Swarm approaching</span></>}
                    </span>
                );
            })}
        </div>
    );
};

export default SwarmBadge;
