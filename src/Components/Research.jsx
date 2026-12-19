import React from "react";
import { useSelector, useDispatch } from 'react-redux';
import { selectResearch } from '../app/selectors';
import { applyResearch, canAfford } from '../app/features/research/researchThunks';
import { startResearch, unitsLeftToStart } from '../app/features/labs/labsThunks';
import { getImage, getResearchImage } from './Images/images';

// What a lab research unlocks, as tiles (2026-12-19): one per effect the player can see.
// unlock / unlockTool show the item's sprite; toolWear shows the tool with "5×" (lasts 5× as long).
// Effects with nothing to show (e.g. none yet) give no tiles.
const unlockTiles = (effects = []) => effects.flatMap(effect => {
    if (effect.unlock) return [{ key: effect.unlock, icon: getImage(effect.unlock), label: effect.unlock }];
    if (effect.unlockTool) return [{ key: effect.unlockTool, icon: getImage(effect.unlockTool), label: effect.unlockTool }];
    if (effect.toolWear) {
        return Object.entries(effect.toolWear).map(([tool, factor]) => {
            const times = Number((1 / factor).toFixed(2));
            return { key: `wear-${tool}`, icon: getImage(tool), count: `${times}×`, label: `${tool} lasts ${times}× as long` };
        });
    }
    return [];
});

// The science packs a lab research still needs (2026-12-19, user's choice): per pack type,
// packs per unit × units not yet started. A unit's packs are used when a lab starts it, so
// packs already in a lab's running unit no longer count. Its own component, so it can read
// that one number from the store (a hook can't be called inside the cards' map).
const PackTiles = ({ researchKey, r, done }) => {
    const unitsLeft = useSelector(state => Math.max(0, unitsLeftToStart(state, researchKey)));
    return (
        <span className="pack-tiles">
            {Object.entries(r.unitCost).map(([pack, perUnit]) => (
                <span key={pack} className="pack-tile" role="img"
                    aria-label={`${pack}: ${perUnit * unitsLeft} still needed`}
                    title={`${pack}: ${perUnit * unitsLeft} still needed (${perUnit} per unit × ${unitsLeft} units not started yet). ${done} / ${r.units} units done.`}>
                    <span className="item-count">{perUnit * unitsLeft}</span>
                    <img src={getImage(pack)} alt="" className="ingredient-image" />
                </span>
            ))}
        </span>
    );
};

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
                    const unlocks = unlockTiles(r.effects);
                    return (
                        <div key={key} className={`research-card pack-research ${active ? 'active' : ''}`}>
                            {/* Factorio-style: the research's own icon beside its name and text */}
                            <div className="pack-research-head">
                                <img src={getResearchImage(key)} alt="" className="research-icon" />
                                <div>
                                    <b>{r.title}</b>
                                    <br />
                                    {r.desc}
                                    <br />
                                    <span className="muted">{r.units} units, each {costText(r.unitCost)} and {r.unitTime} s in a lab</span>
                                </div>
                            </div>
                            {unlocks.length > 0 && (
                                <div className="research-unlocks">
                                    <span className="panel-label">Unlocks</span>
                                    <span className="pack-tiles">
                                        {unlocks.map(u => (
                                            <span key={u.key} className="pack-tile" role="img" aria-label={`Unlocks ${u.label}`} title={u.label}>
                                                {u.count && <span className="item-count">{u.count}</span>}
                                                <img src={u.icon} alt="" className="ingredient-image" />
                                            </span>
                                        ))}
                                    </span>
                                </div>
                            )}
                            <div className="pack-research-row">
                                {/* One tile per pack type, numbered like the craft queue: how many
                                    of that pack the research still needs, so a research needing
                                    several colours can be read at a glance. */}
                                <PackTiles researchKey={key} r={r} done={done} />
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
                // Pre-lab card (restyled 2026-12-19 to match the lab cards): the same width and
                // left-aligned text, and the cost as item tiles (sprite, amount in the corner)
                // in a "Requires" row, like the lab card's "Unlocks" row and science-pack tiles.
                return (
                    <button key={key}
                        onClick={() => dispatch(applyResearch(key))}
                        disabled={!affordable}
                        // Colours live in App.css (.research-card): green = affordable, greyed with a red edge = not yet
                        className={`research-card instant-research ${affordable ? 'affordable' : 'unaffordable'}`}>
                        <span className="instant-research-text">
                            <b>{r.title}</b>
                            <br />
                            {r.desc}
                        </span>
                        <span className="research-unlocks">
                            <span className="panel-label">Requires</span>
                            <span className="pack-tiles">
                                {Object.entries(r.cost).map(([item, quantity]) => (
                                    <span key={item} className="pack-tile" role="img"
                                        aria-label={`${quantity} ${item}`} title={`${item}: ${quantity} needed`}>
                                        <span className="item-count">{quantity}</span>
                                        <img src={getImage(item)} alt="" className="ingredient-image" />
                                    </span>
                                ))}
                            </span>
                        </span>
                    </button>
                );
            })}
        </>
    );
};

// The selector above builds a new object each time; compare its two parts instead of the wrapper.
const shallowPair = (a, b) => a.ores === b.ores && a.ingredients === b.ingredients;

export default Research;
