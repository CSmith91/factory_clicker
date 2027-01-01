import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import { Stepper } from './MachineControls';
import DamageNote from './DamageNote';
import RoundsBar from './RoundsBar';
import {
    addDefence, removeDefence, loadTurretAmmo, unloadTurretAmmo, turretAmmoLimit,
} from '../app/features/defences/defencesThunks';
import { placedDefence, defencesAt } from '../app/features/defences/defencesSlice';
import { itemsForSlot } from '../app/features/player/playerThunks';
import { wallSummary } from '../app/features/defences/walls';

// =====================================================================
// DEFENCES (D53): a section on every active site tile and patch card, shown once Stone Walls
// or Turrets is researched, whichever comes first. Turrets sit above the walls (user's design,
// 2027-01-01). Walls are one count, with a line saying what the layers do. Each row has bulk buttons like machines.
// Under the turrets, once any are placed: their shared ammo slot (step 3), one row per
// unlocked magazine, loaded by hand here or by the place's inserters (ammo first).
// The fighting itself comes in D53 step 4.
// =====================================================================

const WALL = 'Stone Wall';
const TURRET = 'Gun Turret';

const DefenceRow = ({ loc, type, children }) => {
    const placed = useSelector(state => placedDefence(state, loc, type));
    const idle = useSelector(state => state.ingredients[type]?.idleCount || 0);
    return (
        <>
            <div className="control-row">
                <img src={getImage(type)} alt={type} title={type} className="row-icon" />
                <Stepper
                    minusLabel={`Remove ${type} from ${loc}`}
                    plusLabel={`Add ${type} to ${loc}`}
                    minusAction={() => removeDefence(loc, type)}
                    plusAction={() => addDefence(loc, type)}
                >
                    {placed} <span className="muted">({idle} idle)</span>
                </Stepper>
                <DamageNote loc={loc} type={type} placed={placed} />
            </div>
            {children}
        </>
    );
};

const sameList = (a, b) => a.join() === b.join();

const AmmoRow = ({ loc, item }) => {
    const ammo = useSelector(state => defencesAt(state, loc).ammo);
    const limit = useSelector(state => turretAmmoLimit(state, loc));
    return (
        <div className="control-row">
            <img src={getImage(item)} alt={item} title={item} className="row-icon" />
            <RoundsBar item={item} slot={ammo} />
            <Stepper
                minusLabel={`Unload ${item} from the turrets at ${loc}`}
                plusLabel={`Load ${item} into the turrets at ${loc}`}
                minusAction={() => unloadTurretAmmo(loc, item)}
                plusAction={() => loadTurretAmmo(loc, item)}
            >
                {ammo.item === item ? ammo.count : 0} / {limit}
            </Stepper>
        </div>
    );
};

const TurretAmmo = ({ loc }) => {
    const magazines = useSelector(state => itemsForSlot('ammo').filter(name => state.ingredients[name]?.unlocked), sameList);
    const placed = useSelector(state => placedDefence(state, loc, TURRET));
    if (placed < 1) return null;
    return magazines.map(item => <AmmoRow key={item} loc={loc} item={item} />);
};

const Defences = ({ loc }) => {
    const walls = useSelector(state => Boolean(state.unlockables.walls?.unlocked));
    const turrets = useSelector(state => Boolean(state.unlockables.turrets?.unlocked));
    const placedWalls = useSelector(state => placedDefence(state, loc, WALL));
    if (!walls && !turrets) return null;
    return (
        <div className="panel-section defences" aria-label={`Defences at ${loc}`}>
            <p className="panel-label">Defences</p>
            {turrets && (
                <DefenceRow loc={loc} type={TURRET}>
                    <TurretAmmo loc={loc} />
                </DefenceRow>
            )}
            {walls && (
                <DefenceRow loc={loc} type={WALL}>
                    <p className="muted wall-summary">{wallSummary(placedWalls)}</p>
                </DefenceRow>
            )}
        </div>
    );
};

export default Defences;
