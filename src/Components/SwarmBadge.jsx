import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import { swarmsAt, swarmHealth } from '../app/features/swarms/swarms';

// =====================================================================
// SWARM BADGE (stage 11.6b, D48): the biters attacking a site or patch, shown on it.
// One badge per swarm (each wave is its own swarm). The tile it sits on flashes red
// (useUnderAttack); under reduced motion the red stays steady instead.
// =====================================================================

const sameSwarms = (a, b) => a.length === b.length
    && a.every((s, i) => s.id === b[i].id && s.biters.length === b[i].biters.length && s.loc === b[i].loc);

export const useUnderAttack = (loc) =>
    useSelector(state => swarmsAt(state, loc).length > 0) ? 'under-attack' : '';

const SwarmBadge = ({ loc }) => {
    const swarms = useSelector(state => swarmsAt(state, loc), sameSwarms);
    if (swarms.length === 0) return null;
    return (
        <div className="swarm-badges">
            {swarms.map(swarm => {
                const n = swarm.biters.length;
                const label = `${n} ${swarm.enemy.toLowerCase()}${n === 1 ? '' : 's'} attacking`;
                return (
                    <span key={swarm.id} className="swarm-badge" role="status" aria-label={label}
                        title={`${label} (total health ${Math.round(swarmHealth(swarm))})`}>
                        <img src={getImage(swarm.enemy)} alt="" />
                        <span>{n}</span>
                    </span>
                );
            })}
        </div>
    );
};

export default SwarmBadge;
