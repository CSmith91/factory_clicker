import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { getImage } from './Images/images';
import {
    INSERTER_TYPES, inserterGroup, inserterStatus, addInserter, removeInserter,
} from '../app/features/inserters/insertersThunks';
import { showAmount } from '../app/features/machines/common';

const sameList = (a, b) => a.join() === b.join();

// Inserters attached to one location (a site or a patch, D5). One row per unlocked inserter type.
// The icon uses the old game's inserter styles: green carrying, own colour refuelling itself,
// flashing red when a burner has no fuel.
const Inserters = ({ loc }) => {
    const unlocked = useSelector(state => INSERTER_TYPES.filter(t => state.ingredients[t]?.unlocked), sameList);
    if (unlocked.length === 0) return null;
    return (
        <div className="machine-inserters">
            {unlocked.map(type => <InserterRow key={type} loc={loc} type={type} />)}
        </div>
    );
};

const InserterRow = ({ loc, type }) => {
    const dispatch = useDispatch();
    const g = useSelector(state => inserterGroup(state, loc, type));
    const idle = useSelector(state => state.ingredients[type]?.idleCount || 0);
    const status = useSelector(state => inserterStatus(state, loc, type));
    const fuels = Object.entries(g.fuel).filter(([, n]) => n > 0);

    return (
        <div className="site-row">
            <div className={`inserterOnSite ${status}`}>
                <img src={getImage(type)} alt={type} style={{ width: '24px', height: '24px' }} />
            </div>
            <button aria-label={`Remove ${type} from ${loc}`} onClick={() => dispatch(removeInserter(loc, type))}>{'<'}</button>
            <span>{g.count} ({idle} idle)</span>
            <button aria-label={`Add ${type} to ${loc}`} onClick={() => dispatch(addInserter(loc, type))}>{'>'}</button>
            {fuels.map(([name, n]) => <span key={name}>{name}: {showAmount(n)}</span>)}
        </div>
    );
};

export default Inserters;
