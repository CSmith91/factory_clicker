import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';


import CraftQueue from './CraftQueue';
import { getImage } from './Images/images';

// import helpers, hooks, etc
// Crafting is disconnected until it is rebuilt in Phase 4 (see docs/ROADMAP.md).
// utils/craftCore.js and utils/craftBulk.js still depend on OldApp.js variables and do not compile, so they are not imported.
import { selectOres, selectIngredients, selectResearch, selectStorage, getStorageLimit } from '../app/selectors';
import { addAlert } from '../app/features/notifications/notificationsSlice';

const Inventory = () => {

    const dispatch = useDispatch();
    const ores = useSelector(selectOres);
    const ingredients = useSelector(selectIngredients);
    const unlockables = useSelector(selectResearch);
    const craftQueue = useSelector((state) => state.craftQueue.craftQueue); // the array inside the slice, not the slice object
    const debug = useSelector(state => state.debug.debug);
    const storage = useSelector(selectStorage);
    const getStorage = (itemName) => getStorageLimit(storage, itemName);

    // Temporary stand-ins for the crafting functions, so clicks give feedback instead of crashing.
    // They are replaced by the Phase 4 crafting rebuild.
    const checkCraft = (itemName) => {
        dispatch(addAlert(`Crafting is being rebuilt and isn't available yet (${itemName}).`));
    };
    const bulkCheck = checkCraft;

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

    const IngredientList = ({ groupKey, unlockCondition, groupedIngredients, unlockables, checkCraft }) => {
        if (!unlockCondition) return null;
    
        return (
            <div className="ingredient-grid">
                {groupedIngredients[groupKey]?.map(([ingredientName, ingredientData]) => {
                    const isCraftable = ingredientData.isCraftable && unlockables.hammer1.unlocked;
                    const tempData = ingredientData.tempCount;

                    return (
                        <div 
                            key={`div-${ingredientName}`} 
                            className={`ingredient-item ${isCraftable ? 'craftable' : 'uncraftable'}`}
                            onClick={() => isCraftable && checkCraft(ingredientName)}
                            // right click for crafting x5
                            onContextMenu={(e) => {
                                e.preventDefault(); // Prevent the default right-click menu
                          
                                // Attempt to craft 5 times
                                if (isCraftable) {
                                    bulkCheck(ingredientName);
                                }
                            }}
                        >
                            <img src={`${getImage(ingredientName)}`} alt={ingredientName} className="ingredient-image" />
                            {debug && (
                                <div className="ingredient-count">
                                    {ingredientData.count} / {getStorage(ingredientName)} {tempData !== 0 && `(${tempData})`} 
                                    <br />
                                    {ingredientData.idleCount > 0 && (`Available: ${ingredientData.idleCount}`)}
                                    {ingredientData.idleCount === 0 && ingredientData.count > 0 && (`All in use`)}
                                </div>
                            )}
                            {!debug && (
                                <div className="ingredient-count">
                                    {ingredientData.count >= 0 ? ingredientData.count : 0 } / {getStorage(ingredientName)}
                                    <br />
                                    {ingredientData.idleCount > 0 && (`Available: ${ingredientData.idleCount}`)}
                                    {ingredientData.idleCount === 0 && ingredientData.count > 0 && (`All in use`)}
                                </div>
                            )}

                            <div className="ingredient-cost">
                            {Object.entries(ingredientData.cost).map(([costName, costAmount]) => (
                                <div key={`cost-${costName}`} className="cost-item">
                                    {costAmount} {costName}
                                </div>
                            ))}
                        </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    const OreList = () => {
        return (
            <div className="ingredient-grid">
            {Object.entries(ores)
                .filter(([_, oreData]) => oreData.unlocked)
                .map(([oreName, oreData]) => {
                    const isCraftable = oreData.isCraftable && unlockables.hammer1.unlocked;
                    const tempData = oreData.tempCount;
                    return(
                        <div
                            key={`div-${oreName}`} 
                            className={`ingredient-item ${isCraftable ? 'craftable' : 'uncraftable'}`}
                            onClick={() => isCraftable && checkCraft(oreName)}
                        >
                            <img src={`${getImage(oreName)}`} alt={oreName} className="ingredient-image" />
                            {debug && (
                            <div className="ingredient-count">
                                {oreData.count} / {getStorage(oreName)} {tempData !== 0 && `(${tempData})`}
                            </div>
                            )}
                            {!debug && (
                                <div className="ingredient-count">
                                    {oreData.count >= 0 ? oreData.count : 0} / {getStorage(oreName)}
                                </div> 
                            )}
                        </div>
                    )
                })}
            </div>
        )
    }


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
                    {craftQueue && craftQueue.length > 0 && (
                        <CraftQueue />
                    )}
                </div>
        
                {activeSection === 'Logistics' && (
                    <>
                        <IngredientList 
                            groupKey="l2" 
                            unlockCondition={unlockables.belts1.unlocked}
                            groupedIngredients={groupedIngredients}
                            unlockables={unlockables}
                            checkCraft={checkCraft}
                        />
        
                        <IngredientList 
                            groupKey="l3" 
                            unlockCondition={unlockables.inserters1.unlocked}
                            groupedIngredients={groupedIngredients}
                            unlockables={unlockables}
                            checkCraft={checkCraft}
                        />
                    </>
                )}
        
                {activeSection === 'Production' && (
                    <>
                        <IngredientList 
                            groupKey="p3" 
                            unlockCondition={unlockables.furnace1.unlocked}
                            groupedIngredients={groupedIngredients}
                            unlockables={unlockables}
                            checkCraft={checkCraft}
                        />
        
                        <IngredientList 
                            groupKey="p4"
                            unlockCondition={unlockables.furnace1.unlocked}
                            groupedIngredients={groupedIngredients}
                            unlockables={unlockables}
                            checkCraft={checkCraft}
                        />
                    </>
                )}
        
                {activeSection === 'Intermediate Products' && (
                    <>

                        <OreList />

                        <IngredientList 
                            groupKey="i3"
                            unlockCondition={true}  
                            groupedIngredients={groupedIngredients}
                            unlockables={unlockables}
                            checkCraft={checkCraft}
                        />
        
                        <IngredientList 
                            groupKey="i5"
                            unlockCondition={true}  
                            groupedIngredients={groupedIngredients}
                            unlockables={unlockables}
                            checkCraft={checkCraft}
                        />
                    </>
                )}
            </div>
        </div>
    );
    
};

export default Inventory;
