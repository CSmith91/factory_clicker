import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import { ghostAt, ghostCount } from '../app/features/ghosts/ghostsSlice';
import { TICKS_PER_SECOND } from '../app/engine/constants';

// =====================================================================
// GHOST BADGE (stage 11.6c, D48): what swarms destroyed here and the player has not yet
// placed back, as a blue/purple "hologram" of the lost machine with the number missing.
// Hover lists them. It goes when they are all back, or GHOST_BADGE_SECONDS (game time)
// after the latest loss.
// =====================================================================

const plural = (n, type) => `${n} ${type}${n === 1 ? '' : 's'}`;

const GhostBadge = ({ loc }) => {
    const ghost = useSelector(state => ghostAt(state, loc));
    // Whole minutes left, so the badge re-renders once a minute, not every tick
    const minutesLeft = useSelector(state => (ghost
        ? Math.ceil((ghost.expiresAt - state.game.tickCount) / TICKS_PER_SECOND / 60) : 0));
    if (!ghost) return null;
    const n = ghostCount(ghost);
    const types = Object.entries(ghost.lost);
    const list = types.map(([type, count]) => plural(count, type)).join(', ');
    return (
        <span className="ghost-badge" role="status" aria-label={`${n} destroyed, not yet replaced`}
            title={`Destroyed, not yet placed back: ${list}. Clears in about ${minutesLeft} min (game time).`}>
            <img src={getImage(types[0][0])} alt="" />
            <span>{n}</span>
        </span>
    );
};

export default GhostBadge;
