import React, { useId } from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import { ghostAt, ghostCount } from '../app/features/ghosts/ghostsSlice';
import { TICKS_PER_SECOND } from '../app/engine/constants';

// =====================================================================
// GHOST BADGE (stage 11.6c, D48): what swarms destroyed here and the player has not yet
// placed back, as a blue/purple "hologram" of the lost machine with the number missing.
// It goes when they are all back, or GHOST_BADGE_SECONDS (game time) after the latest loss.
// Hover (or keyboard focus) opens a box listing each lost machine: its icon with the number
// in the corner, like the craft and research tiles, its name beside it, and when the memory
// fades.
// =====================================================================

const GhostBadge = ({ loc }) => {
    const tipId = useId();
    const ghost = useSelector(state => ghostAt(state, loc));
    // Whole minutes left, so the badge re-renders once a minute, not every tick
    const minutesLeft = useSelector(state => (ghost
        ? Math.max(1, Math.ceil((ghost.expiresAt - state.game.tickCount) / TICKS_PER_SECOND / 60)) : 0));
    if (!ghost) return null;
    const n = ghostCount(ghost);
    const types = Object.entries(ghost.lost);
    return (
        <span className="ghost-badge" role="status" tabIndex={0}
            aria-label={`${n} destroyed, not yet replaced`} aria-describedby={tipId}>
            <img src={getImage(types[0][0])} alt="" />
            <span>{n}</span>
            <span className="ghost-tip" role="tooltip" id={tipId}>
                {types.map(([type, count]) => (
                    <span key={type} className="ghost-tip-row">
                        <span className="ghost-tip-icon">
                            <img src={getImage(type)} alt="" />
                            <span className="ghost-tip-count">{count}</span>
                        </span>
                        <span className="ghost-tip-name">{type}</span>
                    </span>
                ))}
                <span className="ghost-tip-note">
                    This memory will disappear in about {minutesLeft} {minutesLeft === 1 ? 'minute' : 'minutes'}.
                </span>
            </span>
        </span>
    );
};

export default GhostBadge;
