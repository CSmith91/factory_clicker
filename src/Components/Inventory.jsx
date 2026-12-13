import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';


import CraftQueue from './CraftQueue';
import { getImage } from './Images/images';

import { selectOres, selectIngredients, selectResearch, selectStorage, selectIncoming, getStorageLimit } from '../app/selectors';
import { queueCraft } from '../app/features/crafting/craftingThunks';

// ---------------------------------------------------------------------
// The item grids. These MUST be defined here, outside Inventory: a component defined
// inside another component's render is a brand-new component type on every render, so
// React throws its DOM away and rebuilds it. Inventory re-renders up to 20× a second
// while crafting, and a click whose press and release land on different (rebuilt) DOM
// nodes is dropped by the browser: that was the "second click is ignored" bug.
// ---------------------------------------------------------------------
const ItemTile = ({ name, data, craftable, incoming, debug, limit, onCraft, onBulk }) => (
    <div
        className={`ingredient-item ${craftable ? 'craftable' : 'uncraftable'}`}
        onClick={() => craftable && onCraft(name)}
        // right click for crafting x5
        onContextMenu={(e) => {
            e.preventDefault(); // Prevent the default right-click menu
            if (craftable && onBulk) onBulk(name);
        }}
    >
        <img src={`${getImage(name)}`} alt={name} className="ingredient-image" />
        <div className="ingredient-count">
            {Math.max(0, data.count)} / {limit} {debug && incoming !== 0 && `(${incoming})`}
            {data.idleCount !== undefined && (
                <>
                    <br />
                    {data.idleCount > 0 && (`Available: ${data.idleCount}`)}
                    {data.idleCount === 0 && data.count > 0 && (`All in use`)}
                </>
            )}
        </div>
        {data.cost && (
            <div className="ingredient-cost">
                {Object.entries(data.cost).map(([costName, costAmount]) => (
                    <div key={`cost-${costName}`} className="cost-item">
                        {costAmount} {costName}
                    </div>
                ))}
            </div>
        )}
    </div>
);

const IngredientList = ({ groupKey, unlockCondition, groupedIngredients, hammer, incoming, debug, storage, onCraft, onBulk }) => {
    if (!unlockCondition) return null;
    return (
        <div className="ingredient-grid">
            {groupedIngredients[groupKey]?.map(([name, data]) => (
                <ItemTile
                    key={`div-${name}`} name={name} data={data}
                    craftable={data.isCraftable && hammer}
                    incoming={incoming[name] || 0} debug={debug}
                    limit={getStorageLimit(storage, name)}
                    onCraft={onCraft} onBulk={onBulk}
                />
            ))}
        </div>
    );
};

const OreList = ({ ores, hammer, incoming, debug, storage, onCraft }) => (
    <div className="ingredient-grid">
        {Object.entries(ores)
            .filter(([_, data]) => data.unlocked)
            .map(([name, data]) => (
                <ItemTile
                    key={`div-${name}`} name={name} data={data}
                    craftable={data.isCraftable && hammer}
                    incoming={incoming[name] || 0} debug={debug}
                    limit={getStorageLimit(storage, name)}
                    onCraft={onCraft}
                />
            ))}
    </div>
);

const NO_INCOMING = {};

const Inventory = () => {

    const dispatch = useDispatch();
    const ores = useSelector(selectOres);
    const ingredients = useSelector(selectIngredients);
    const unlockables = useSelector(selectResearch);
    // Only "is anything queued?", not the jobs themselves (they change every tick while crafting).
    const hasJobs = useSelector((state) => state.craftQueue.jobs.length > 0);
    const debug = useSelector(state => state.debug.debug);
    // What the craft queue will still deliver: only needed for the debug view.
    const incoming = useSelector(state => (debug ? selectIncoming(state) : NO_INCOMING));
    const storage = useSelector(selectStorage);

    // Left-click crafts 1, right-click crafts a batch of up to 5 (decision D15).
    // The checks and alerts live in the queueCraft thunk, not here, so the UI stays simple.
    const checkCraft = (itemName) => dispatch(queueCraft(itemName, 1));
    const bulkCheck = (itemName) => dispatch(queueCraft(itemName, 5));
    const hammer = unlockables.hammer1.unlocked;

    // Determine which menu is visible to the player
    const [activeSection, setActiveSection] = useState('Intermediate Products');

    // Group ingredients by their group property
    const groupedIngredients = Object.entries(ingredients)
    .filter(([_, ingredientData]) => ingredientData.unlocked) // Check only unlocked
    .reduce((groups, [ingredientName, ingredientData]) => {
        // Initialize the group if not already created
        if (!groups[ingredientData.group]) {
            groups[ingredientData.group] = [];
        }
        // Append the ingredient to the correct group
        groups[ingredientData.group].push([ingredientName, ingredientData]);
        return groups;
    }, {});

    return (
        <div>
            <h2>Inventory</h2>
            <div className="inventory-div">
                <div className="section-navigation">
                    {(unlockables.belts1.unlocked || unlockables.inserters1.unlocked) && (
                        <button onClick={() => setActiveSection('Logistics')} className={activeSection === 'Logistics' ? 'active' : ''}>
                            <img src={`${getImage('Logistics')}`} alt={'Logistics'} className="menu-image" />
                        </button>
                    )}
                    {unlockables.furnace1.unlocked && (
                    <>                        
                        <button onClick={() => setActiveSection('Production')} className={activeSection === 'Production' ? 'active' : ''}>
                            <img src={`${getImage('Production')}`} alt={'Production'} className="menu-image" />
                        </button>
                        <button onClick={() => setActiveSection('Intermediate Products')} className={activeSection === 'Intermediate Products' ? 'active' : ''}>
                            <img src={`${getImage('Intermediate Products')}`} alt={'Intermediate Products'} className="menu-image" />
                        </button>
                    </>
                    )}
                </div>
        
                <div className='craftList'>
                    {hasJobs && (
                        <CraftQueue />
                    )}
                </div>
        
                {activeSection === 'Logistics' && (
                    <>
                        <IngredientList 
                            groupKey="l2" 
                            unlockCondition={unlockables.belts1.unlocked}
                            groupedIngredients={groupedIngredients}
                            hammer={hammer} incoming={incoming} debug={debug} storage={storage}
                            onCraft={checkCraft} onBulk={bulkCheck}
                        />
        
                        <IngredientList 
                            groupKey="l3" 
                            unlockCondition={unlockables.inserters1.unlocked}
                            groupedIngredients={groupedIngredients}
                            hammer={hammer} incoming={incoming} debug={debug} storage={storage}
                            onCraft={checkCraft} onBulk={bulkCheck}
                        />
                    </>
                )}
        
                {activeSection === 'Production' && (
                    <>
                        <IngredientList 
                            groupKey="p3" 
                            unlockCondition={unlockables.furnace1.unlocked}
                            groupedIngredients={groupedIngredients}
                            hammer={hammer} incoming={incoming} debug={debug} storage={storage}
                            onCraft={checkCraft} onBulk={bulkCheck}
                        />
        
                        <IngredientList 
                            groupKey="p4"
                            unlockCondition={unlockables.furnace1.unlocked}
                            groupedIngredients={groupedIngredients}
                            hammer={hammer} incoming={incoming} debug={debug} storage={storage}
                            onCraft={checkCraft} onBulk={bulkCheck}
                        />
                    </>
                )}
        
                {activeSection === 'Intermediate Products' && (
                    <>

                        <OreList ores={ores} hammer={hammer} incoming={incoming} debug={debug} storage={storage} onCraft={checkCraft} />

                        <IngredientList 
                            groupKey="i3"
                            unlockCondition={true}  
                            groupedIngredients={groupedIngredients}
                            hammer={hammer} incoming={incoming} debug={debug} storage={storage}
                            onCraft={checkCraft} onBulk={bulkCheck}
                        />
        
                        <IngredientList 
                            groupKey="i5"
                            unlockCondition={true}  
                            groupedIngredients={groupedIngredients}
                            hammer={hammer} incoming={incoming} debug={debug} storage={storage}
                            onCraft={checkCraft} onBulk={bulkCheck}
                        />
                    </>
                )}
            </div>
        </div>
    );
    
};

export default Inventory;
