import React from 'react';
import { useSelector } from 'react-redux';
import { magazineSize } from '../app/features/player/playerThunks';

// Rounds left in the magazine being fired (stage 11.5+, D47): a slim vertical orange bar that
// empties downwards as shots are fired, and fills again when the next magazine is opened.
// Shown in the kit tile's ammo row and beside each Shoot trees button, and (D53) in a turret
// ammo row, which passes that place's slot as `slot` instead of the player's.
const RoundsBar = ({ item, slot }) => {
    const playerAmmo = useSelector(state => state.player.ammo);
    const ammo = slot || playerAmmo;
    const shown = item || ammo.item;
    const mine = Boolean(shown) && ammo.item === shown;
    const size = magazineSize(shown);
    const fill = mine && size > 0 ? ammo.rounds / size : 0;
    return (
        <div className="rounds-bar" role="meter" aria-label={`Rounds left in the current ${shown || 'magazine'}`}
            aria-valuemin={0} aria-valuemax={size} aria-valuenow={mine ? ammo.rounds : 0}
            title={mine ? `${ammo.rounds} / ${size} rounds left in this magazine` : 'No magazine loaded'}>
            <div style={{ height: `${fill * 100}%` }} />
        </div>
    );
};

export default RoundsBar;
