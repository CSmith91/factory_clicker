import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import {
    INSERTER_TYPES, INSERTER_BANDS, bandOf, bandCount, inserterGroup, inserterStatus, addInserter, removeInserter,
} from '../app/features/inserters/insertersThunks';
import { showAmount } from '../app/features/machines/common';
import { patchKey, patchNeedsInserters, inserterCap } from '../app/features/inserters/locations';
import { INSERTERS_PER_UNIT_PER_BAND } from '../data/sites';
import { Stepper } from './MachineControls';
import DamageNote from './DamageNote';

const sameList = (a, b) => a.join() === b.join();

// Inserters attached to one location (a site or a patch, D5). One row per unlocked inserter type,
// grouped by band (D55), each band headed by how many it holds of its cap.
// The icon uses the old game's inserter styles: green carrying, own colour refuelling itself,
// flashing red when a burner has no fuel.
const Inserters = ({ loc }) => {
    const unlocked = useSelector(state => INSERTER_TYPES.filter(t => state.ingredients[t]?.unlocked), sameList);
    if (unlocked.length === 0) return null;
    return (
        <div className="panel-section">
            {INSERTER_BANDS.filter(band => unlocked.some(t => bandOf(t) === band)).map(band => (
                <React.Fragment key={band}>
                    <BandHeader loc={loc} band={band} />
                    {unlocked.filter(t => bandOf(t) === band).map(type => <InserterRow key={type} loc={loc} type={type} />)}
                </React.Fragment>
            ))}
        </div>
    );
};

// On a patch card: shown only while the patch has something to feed (patchNeedsInserters).
export const PatchInserters = ({ ore }) => {
    const needed = useSelector(state => patchNeedsInserters(state, ore));
    return needed ? <Inserters loc={patchKey(ore)} /> : null;
};

const BandHeader = ({ loc, band }) => {
    const count = useSelector(state => bandCount(state, loc, band));
    const cap = useSelector(state => inserterCap(state, loc));
    const title = `Each band holds ${INSERTERS_PER_UNIT_PER_BAND} inserters per furnace, assembler, lab, boiler, burner drill or Gun Turret here.`;
    return (
        <div className={`muted inserter-band${count > 0 && count >= cap ? ' band-full' : ''}`} title={title}>
            Band {band} inserters: {count} / {cap}
        </div>
    );
};

const InserterRow = ({ loc, type }) => {
    const g = useSelector(state => inserterGroup(state, loc, type));
    const idle = useSelector(state => state.ingredients[type]?.idleCount || 0);
    const status = useSelector(state => inserterStatus(state, loc, type));
    const fuels = Object.entries(g.fuel).filter(([, n]) => n > 0);

    return (
        <div className="control-row">
            <div className={`inserterOnSite ${status}`}>
                <img src={getImage(type)} alt={type} title={type} className="row-icon" />
            </div>
            <Stepper
                minusLabel={`Remove ${type} from ${loc}`}
                plusLabel={`Add ${type} to ${loc}`}
                minusAction={() => removeInserter(loc, type)}
                plusAction={() => addInserter(loc, type)}
            >
                {g.count} <span className="muted">({idle} idle)</span>
            </Stepper>
            {fuels.map(([name, n]) => <span key={name} className="muted">{name}: {showAmount(n)}</span>)}
            <DamageNote loc={loc} type={type} placed={g.count} />
        </div>
    );
};

export default Inserters;
