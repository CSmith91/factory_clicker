import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import { Stepper } from './MachineControls';
import DamageNote from './DamageNote';
import { addDefence, removeDefence } from '../app/features/defences/defencesThunks';
import { placedDefence } from '../app/features/defences/defencesSlice';
import { wallSummary } from '../app/features/defences/walls';

// =====================================================================
// DEFENCES (D53): a section on every active site tile and patch card, shown once Stone Walls
// or Turrets is researched, whichever comes first. Walls sit above the turrets (user's design):
// one count, with a line saying what the layers do. Each row has bulk buttons like machines.
// Turret ammo and the fighting itself come in later D53 steps.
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

const Defences = ({ loc }) => {
    const walls = useSelector(state => Boolean(state.unlockables.walls?.unlocked));
    const turrets = useSelector(state => Boolean(state.unlockables.turrets?.unlocked));
    const placedWalls = useSelector(state => placedDefence(state, loc, WALL));
    if (!walls && !turrets) return null;
    return (
        <div className="panel-section defences" aria-label={`Defences at ${loc}`}>
            <p className="panel-label">Defences</p>
            {walls && (
                <DefenceRow loc={loc} type={WALL}>
                    <p className="muted wall-summary">{wallSummary(placedWalls)}</p>
                </DefenceRow>
            )}
            {turrets && <DefenceRow loc={loc} type={TURRET} />}
        </div>
    );
};

export default Defences;
