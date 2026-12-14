import React from "react";
import { useSelector, useDispatch } from 'react-redux';
import { selectResearch } from '../app/selectors';
import { applyResearch, canAfford } from '../app/features/research/researchThunks';

// The list of available research (ported from pre-redux/Components/Research.jsx in Phase 5).
// Shown inside ResearchScreen (3b). Lists research that is visible and not yet done. Green = affordable.
// What a research does when clicked is data (src/data/research.js), applied by applyResearch.
const Research = () => {
    const dispatch = useDispatch();
    const research = useSelector(selectResearch);
    // Only re-render when counts change; canAfford reads ores and ingredients
    const affordState = useSelector(state => ({ ores: state.ores, ingredients: state.ingredients }), shallowPair);

    const available = Object.entries(research).filter(([_, r]) => r.isVisible && !r.unlocked);
    if (available.length === 0) return <p className="muted">Nothing to research right now.</p>;

    const costText = (cost) => Object.entries(cost).map(([item, quantity]) => `${quantity} ${item}`).join(', ');

    return (
        <>
            {available.map(([key, r]) => {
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
