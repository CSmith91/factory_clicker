import React from "react";
import { useSelector, useDispatch } from 'react-redux';
import { selectResearch } from '../app/selectors';
import { applyResearch, canAfford } from '../app/features/research/researchThunks';
import { startResearch } from '../app/features/labs/labsThunks';
import { getImage } from './Images/images';

// The list of available research (ported from pre-redux/Components/Research.jsx in Phase 5).
// Shown inside ResearchScreen (3b). Lists research that is visible and not yet done. Green = affordable.
// What a research does when clicked is data (src/data/research.js), applied by applyResearch.
// Pack researches (stage 9.3) are done by labs: their card shows the cost per unit, the
// units done, and a Start button that makes it the one active research (D32).
const Research = () => {
    const dispatch = useDispatch();
    const research = useSelector(selectResearch);
    // Only re-render when counts change; canAfford reads ores and ingredients
    const affordState = useSelector(state => ({ ores: state.ores, ingredients: state.ingredients }), shallowPair);

    const labs = useSelector(state => state.labResearch);
    const available = Object.entries(research).filter(([_, r]) => r.isVisible && !r.unlocked);
    if (available.length === 0) return <p className="muted">Nothing to research right now.</p>;

    const costText = (cost) => Object.entries(cost).map(([item, quantity]) => `${quantity} ${item}`).join(', ');

    return (
        <>
            {available.map(([key, r]) => {
                if (r.units) {
                    const done = labs.unitsDone[key] || 0;
                    const active = labs.active === key;
                    const action = active ? 'Researching' : done > 0 ? 'Resume' : 'Start';
                    return (
                        <div key={key} className={`research-card pack-research ${active ? 'active' : ''}`} style={{ margin: '10px' }}>
                            <b>{r.title}</b>
                            <br />
                            {r.desc}
                            <br />
                            {r.units} units, each {costText(r.unitCost)} and {r.unitTime} s in a lab
                            <div className="pack-research-row">
                                {/* One tile per pack type, styled like the craft-menu tiles: the pack's
                                    sprite with the total needed in the corner (user's choice), so a
                                    research needing several colours can be read at a glance. */}
                                <span className="pack-tiles">
                                    {Object.entries(r.unitCost).map(([pack, perUnit]) => (
                                        <span key={pack} className="pack-tile" role="img"
                                            aria-label={`${pack}: ${perUnit * r.units} needed`}
                                            title={`${pack}: ${perUnit * r.units} needed (${perUnit} per unit × ${r.units} units). ${done} / ${r.units} units done.`}>
                                            <span className="pack-tile-count">{perUnit * r.units}</span>
                                            <img src={getImage(pack)} alt="" className="ingredient-image" />
                                        </span>
                                    ))}
                                </span>
                                <button className="small-button" disabled={active}
                                    aria-label={`${action} ${r.title}`}   // one button per card: say which
                                    onClick={() => dispatch(startResearch(key))}>
                                    {action}
                                </button>
                            </div>
                            <progress className="machine-progress" max={r.units} value={done}
                                aria-label={`${r.title} progress`} title={`${done} / ${r.units} units`} />
                        </div>
                    );
                }
                const affordable = canAfford(affordState, r.cost);
                return (
                    <div key={key} style={{ margin: '10px' }}>
                        <button
                            onClick={() => dispatch(applyResearch(key))}
                            disabled={!affordable}
                            // Colours live in App.css (.research-card): green = affordable, greyed with a red edge = not yet
                            className={`research-card ${affordable ? 'affordable' : 'unaffordable'}`}>
                            <b>{r.title}</b>
                            <br />
                            {r.desc}
                            <br />
                            {affordable ? `Use ${costText(r.cost)}` : `(Requires ${costText(r.cost)})`}
                        </button>
                    </div>
                );
            })}
        </>
    );
};

// The selector above builds a new object each time; compare its two parts instead of the wrapper.
const shallowPair = (a, b) => a.ores === b.ores && a.ingredients === b.ingredients;

export default Research;
