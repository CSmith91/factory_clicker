import React, { useId } from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import { ghostAt, ghostCount } from '../app/features/ghosts/ghostsSlice';
import { TICKS_PER_SECOND } from '../app/engine/constants';

// =====================================================================
// GHOST BADGES (stage 11.6c, D48): what swarms destroyed here and the player has not yet
// placed back, as blue/purple "holograms". One badge per type lost (2026-12-30, user's
// request), each with the number of that type missing, so 2 Burner Inserters and 2 Burner
// Drills show as two badges of 2, not one badge of 4 with an inserter on it.
// They go when all are back, or GHOST_BADGE_SECONDS (game time) after the latest loss.
// Hover (or keyboard focus) on a badge opens a box: its icon with the number in the corner,
// like the craft and research tiles, its name beside it, and when the memory fades.
// =====================================================================

const OneGhost = ({ type, count, minutesLeft }) => {
    const tipId = useId();
    return (
        <span className="ghost-badge" tabIndex={0}
            aria-label={`${count} ${type} destroyed, not yet replaced`} aria-describedby={tipId}>
            <img src={getImage(type)} alt="" />
            <span>{count}</span>
            <span className="ghost-tip" role="tooltip" id={tipId}>
                <span className="ghost-tip-row">
                    <span className="ghost-tip-icon">
                        <img src={getImage(type)} alt="" />
                        <span className="ghost-tip-count">{count}</span>
                    </span>
                    <span className="ghost-tip-name">{type}</span>
                </span>
                <span className="ghost-tip-note">
                    This memory will disappear in about {minutesLeft} {minutesLeft === 1 ? 'minute' : 'minutes'}.
                </span>
            </span>
        </span>
    );
};

const GhostBadge = ({ loc }) => {
    const ghost = useSelector(state => ghostAt(state, loc));
    // Whole minutes left, so the badges re-render once a minute, not every tick
    const minutesLeft = useSelector(state => (ghost
        ? Math.max(1, Math.ceil((ghost.expiresAt - state.game.tickCount) / TICKS_PER_SECOND / 60)) : 0));
    if (!ghost || ghostCount(ghost) < 1) return null;
    return (
        <span className="ghost-badges" role="status" aria-label="Destroyed, not yet replaced">
            {Object.entries(ghost.lost).filter(([, count]) => count > 0).map(([type, count]) => (
                <OneGhost key={type} type={type} count={count} minutesLeft={minutesLeft} />
            ))}
        </span>
    );
};

export default GhostBadge;
