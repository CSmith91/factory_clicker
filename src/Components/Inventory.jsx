import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';

import CraftQueue from './CraftQueue';
import { getImage } from './Images/images';
import { useUiPref } from '../hooks/useUiPref';
import { useGuideMark } from './Guide';

import { selectOres, selectIngredients, selectResearch, selectStorage, selectIncoming, getStorageLimit } from '../app/selectors';
import { queueCraft, FAIL_MESSAGES } from '../app/features/crafting/craftingThunks';
import { planCraft, usableCount } from '../app/features/crafting/planner';
import { changeReserve, reserveOf, RESERVE_STEP } from '../app/features/reserves/reservesSlice';

// =====================================================================
// INVENTORY (restyle 3c, D24): two panels side by side, like Factorio.
//   Stock: everything you have, with counts. Each tile's lock sets a minimum that
//          inserters won't take below (e.g. keep Wood for repairs).
//   Craft: the recipes, by tab. Each lists its cost as have/need, so you can see
//          at a glance whether you can make it. Collapsible.
// Items you can both own and craft (Gear, Stone Furnace...) appear in both.
//
// The tiles and grids MUST be defined here, outside Inventory: a component defined
// inside another component's render is a new component type on every render, so React
// rebuilds its DOM, and Inventory re-renders up to 20× a second while crafting. A click
// whose press and release land on different (rebuilt) nodes is dropped by the browser:
// that was the "second click is ignored" bug (D21).
// =====================================================================

// Inventory tabs and the item groups (data/items.js `group`) each one holds.
// Tab order as in the old game (and Factorio): Logistics, Production, Intermediate Products.
// Intermediate Products is still the tab open at the start.
const TABS = [
    { name: 'Logistics', groups: ['l2', 'l3', 'l4'] },    // l4: Pipe (stage 8.1)
    { name: 'Production', groups: ['p1', 'p2', 'p3', 'p4', 'p5'] },   // p1: Repair Pack (11.5); p2: Boiler, Steam Engine (stage 8.1); p5: Lab (Phase 9)
    { name: 'Intermediate Products', groups: ['i3', 'i5', 'i6'] },   // i6: science packs (Phase 9)
    { name: 'Military', groups: ['m1', 'm2', 'm4', 'm8', 'm9'] },     // m1: Radar (stage 8.9), Pistol; m2: Firearm Magazine; m4: Light Armour (11.5); m8: Stone Wall, m9: Gun Turret (D53)
];
// Stock lists items in this order (unchanged by the tab order): intermediates, then production, then logistics, then military.
const ALL_GROUPS = ['i3', 'i5', 'i6', 'p1', 'p2', 'p3', 'p4', 'p5', 'l2', 'l3', 'l4', 'm1', 'm2', 'm4', 'm8', 'm9'];

// Which groups the player can see yet (the same research gates as before 3c).
const visibleGroups = (research) => ({
    i3: true,
    i5: true,
    p3: research.furnace1.unlocked,
    p4: research.furnace1.unlocked,
    l2: research.belts1.unlocked,
    l3: research.inserters1.unlocked,
    // Power items appear with "Boilers, Pipes and Steam Engines" (D26)
    p2: research.boiler.unlocked,
    l4: research.boiler.unlocked,
    // Military: Radar, with the Radar research (stage 8.9); Pistol, Firearm Magazine, Light Armour
    // and the Repair Pack (Production) with Hardcore Metal Work (stage 11.5, D46)
    m1: research.radar.unlocked || research.metalwork1.unlocked,
    m2: research.metalwork1.unlocked,
    m4: research.metalwork1.unlocked,
    m8: Boolean(research.walls?.unlocked),     // Stone Wall, with Stone Walls (D53)
    m9: Boolean(research.turrets?.unlocked),   // Gun Turret, with Turrets (D53)
    p1: research.metalwork1.unlocked,
    // Science packs with the Red Science research, the Lab with Advanced Research (Phase 9, D32)
    i6: research.redScience.unlocked,
    p5: research.labs.unlocked,
});

const NO_INCOMING = {};

// ---------------------------------------------------------------------
// Stock: one tile per item you have unlocked
// ---------------------------------------------------------------------
const StockTile = ({ name, data, limit, incoming, debug }) => {
    const dispatch = useDispatch();
    const reserve = useSelector(state => reserveOf(state, name));
    const [editing, setEditing] = useState(false);
    const change = (amount) => dispatch(changeReserve({ itemName: name, amount }));

    return (
        <div className="stock-item" title={name}>
            {/* Minimum: inserters only take what is above it (user's request, 2026-12-16) */}
            <button
                className={`reserve-toggle ${reserve > 0 ? 'set' : ''}`}
                aria-label={`Minimum for ${name}`}
                aria-expanded={editing}
                title={reserve > 0 ? `Inserters keep at least ${reserve} ${name} for you` : `Set a minimum of ${name} that inserters won't take`}
                onClick={() => setEditing(open => !open)}
            >
                🔒{reserve > 0 && <span className="reserve-amount">{reserve}</span>}
            </button>
            <img src={getImage(name)} alt={name} className="ingredient-image" />
            <div className="ingredient-count">
                {Math.max(0, data.count)} / {limit} {debug && incoming !== 0 && `(${incoming})`}
            </div>
            {data.idleCount !== undefined && (
                <div className="stock-idle muted">
                    {data.idleCount > 0 && `${data.idleCount} idle`}
                    {data.idleCount === 0 && data.count > 0 && 'all in use'}
                </div>
            )}
            {editing && (
                <div className="reserve-editor">
                    <span className="muted">Keep</span>
                    <button aria-label={`Lower minimum for ${name}`} onClick={() => change(-RESERVE_STEP)} disabled={reserve === 0}>−</button>
                    <span aria-label={`Minimum ${name}`}>{reserve}</span>
                    <button aria-label={`Raise minimum for ${name}`} onClick={() => change(RESERVE_STEP)}>+</button>
                </div>
            )}
        </div>
    );
};

// ---------------------------------------------------------------------
// Craft: one button per recipe, with have/need for each ingredient
// ---------------------------------------------------------------------
// Why a craft would fail right now ('storage', 'broken', 'resources', 'hammer'), or null if it would work.
// Uses the same planner as the craft itself, so the tile and the click always agree.
const selectCraftBlock = (name) => (state) => {
    const incoming = selectIncoming(state)[name] || 0;
    const plan = planCraft(state, name, 1, incoming);
    return plan.units > 0 ? null : plan.reason;
};

const CostLine = ({ item, need, tileCanCraft }) => {
    const have = useSelector(state => usableCount(state, item));
    // Enough: normal. Short, but the planner will hand-craft the rest: amber. Short and stuck: red.
    const status = have >= need ? '' : (tileCanCraft ? 'will-craft' : 'short');
    const hint = have >= need ? '' : (tileCanCraft ? ' (the rest will be crafted)' : ' (not enough)');
    return (
        <div className={`cost-line ${status}`} title={`${item}: have ${have}, need ${need}${hint}`}>
            <img src={getImage(item)} alt={item} />
            <span>{Math.max(0, have)}/{need}</span>
        </div>
    );
};

const CraftTile = ({ name, data, onCraft, onBulk }) => {
    const block = useSelector(selectCraftBlock(name));
    const mark = useGuideMark();   // beginner's guide outline (D39)
    const canCraft = block === null;
    return (
        <button
            className={`craft-item ${canCraft ? '' : 'blocked'} ${mark(`craft:${name}`)}`}
            aria-label={`Craft ${name}`}
            title={canCraft ? `${name}: click to craft 1, right-click for 5` : FAIL_MESSAGES[block](name)}
            onClick={() => onCraft(name)}
            // right click crafts a batch of up to 5 (D15)
            onContextMenu={(e) => {
                e.preventDefault();
                onBulk(name);
            }}
        >
            <span className="craft-owned">{Math.max(0, data.count)}</span>
            <img src={getImage(name)} alt="" className="ingredient-image" />
            <span className="craft-costs">
                {Object.entries(data.cost || {}).map(([item, need]) => (
                    <CostLine key={item} item={item} need={need} tileCanCraft={canCraft} />
                ))}
            </span>
        </button>
    );
};

// ---------------------------------------------------------------------
// The two panels
// ---------------------------------------------------------------------
const Inventory = () => {
    const dispatch = useDispatch();
    const ores = useSelector(selectOres);
    const ingredients = useSelector(selectIngredients);
    const research = useSelector(selectResearch);
    // Only "is anything queued?", not the jobs themselves (they change every tick while crafting).
    const hasJobs = useSelector((state) => state.craftQueue.jobs.length > 0);
    const debug = useSelector(state => state.debug.debug);
    // What the craft queue will still deliver: only needed for the debug view.
    const incoming = useSelector(state => (debug ? selectIncoming(state) : NO_INCOMING));
    const storage = useSelector(selectStorage);
    const [activeTab, setActiveTab] = useState('Intermediate Products');
    const [craftCollapsed, setCraftCollapsed] = useUiPref('craft-collapsed', false);

    // Left-click crafts 1, right-click crafts a batch of up to 5 (D15).
    // The checks and alerts live in the queueCraft thunk, not here, so the UI stays simple.
    const craftOne = (itemName) => dispatch(queueCraft(itemName, 1));
    const craftFive = (itemName) => dispatch(queueCraft(itemName, 5));
    const hammer = research.hammer1.unlocked;

    const groupOk = visibleGroups(research);
    const unlockedIn = (group) => Object.entries(ingredients)
        .filter(([, data]) => data.unlocked && data.group === group);

    // Stock: ores first, then every visible group in tab order
    const stock = [
        // fluids (Water) are never stored: they flow from pumps to machines (D26)
        ...Object.entries(ores).filter(([, data]) => data.unlocked && !data.isFluid),
        ...ALL_GROUPS.filter(g => groupOk[g]).flatMap(unlockedIn),
    ];

    // Craft: the tabs with at least one visible group; the chosen tab's craftable recipes
    const tabs = TABS.filter(t => t.groups.some(g => groupOk[g]));
    const tab = tabs.find(t => t.name === activeTab) || tabs[0];
    // The guide points at a recipe: outline whatever is in the way of it, the panel or its tab (D39)
    const mark = useGuideMark();
    const markTab = (t) => (t === tab ? ''
        : t.groups.filter(g => groupOk[g]).flatMap(unlockedIn).map(([name]) => mark(`craft:${name}`)).join(''));
    const recipes = tab.groups.filter(g => groupOk[g]).flatMap(unlockedIn).filter(([, data]) => data.isCraftable);

    return (
        <div>
            <h2 className="lit-at-night">Inventory</h2>
            <div className="inventory-div inventory-split">
                <div className="stock-panel">
                    <p className="panel-label">Stock</p>
                    <div className="stock-grid">
                        {stock.map(([name, data]) => (
                            <StockTile key={name} name={name} data={data}
                                limit={getStorageLimit(storage, name)}
                                incoming={incoming[name] || 0} debug={debug} />
                        ))}
                    </div>
                </div>

                {craftCollapsed ? (
                    <button className={`craft-expand ${tabs.map(markTab).join('') || recipes.map(([name]) => mark(`craft:${name}`)).join('')}`} aria-label="Show crafting" aria-expanded="false"
                        title="Show crafting" onClick={() => setCraftCollapsed(false)}>
                        ◂ Craft
                    </button>
                ) : (
                    <div className="craft-panel">
                        <div className="panel-head">
                            <p className="panel-label">Craft</p>
                            <button className="collapse-toggle" aria-label="Hide crafting" aria-expanded="true"
                                title="Hide crafting" onClick={() => setCraftCollapsed(true)}>
                                ▸
                            </button>
                        </div>

                        {tabs.length > 1 && (
                            <div className="section-navigation">
                                {tabs.map(t => (
                                    <button key={t.name} onClick={() => setActiveTab(t.name)}
                                        className={t === tab ? 'active' : markTab(t)} title={t.name}>
                                        <img src={getImage(t.name)} alt={t.name} className="menu-image" />
                                    </button>
                                ))}
                            </div>
                        )}

                        {!hammer ? (
                            <p className="muted">Research the Hammer to craft by hand.</p>
                        ) : recipes.length === 0 ? (
                            <p className="muted">Nothing to craft here yet.</p>
                        ) : (
                            <div className="craft-grid">
                                {recipes.map(([name, data]) => (
                                    <CraftTile key={name} name={name} data={data} onCraft={craftOne} onBulk={craftFive} />
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div className='craftList'>
                {hasJobs && <CraftQueue />}
            </div>
        </div>
    );
};

export default Inventory;
