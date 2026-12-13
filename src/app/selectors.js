import { createSelector } from '@reduxjs/toolkit';
import { ORE_DEFS, INGREDIENT_DEFS } from '../data/items';
import { RESEARCH_DEFS } from '../data/research';
import { TOOL_DEFS } from '../data/tools';

// ---------------------------------------------------------------------
// Merge selectors
// Static definitions (src/data) + changing state (Redux) = the full item,
// in the same shape components used before Phase 2 split them apart.
// createSelector memoises: the merged object is only rebuilt when that
// slice of state actually changes, so components don't re-render for nothing.
// ---------------------------------------------------------------------
const mergeDefs = (defs, state) => {
    const merged = {};
    for (const name of Object.keys(defs)) {
        merged[name] = { ...defs[name], ...state[name] };
    }
    return merged;
};

export const selectOres = createSelector([state => state.ores], ores => mergeDefs(ORE_DEFS, ores));
export const selectIngredients = createSelector([state => state.ingredients], ings => mergeDefs(INGREDIENT_DEFS, ings));
export const selectResearch = createSelector([state => state.unlockables], research => mergeDefs(RESEARCH_DEFS, research));
export const selectTools = createSelector([state => state.tools], tools => mergeDefs(TOOL_DEFS, tools));

// ---------------------------------------------------------------------
// Storage (replaces hooks/useStorageHelpers.js)
// ---------------------------------------------------------------------
export const selectStorage = state => state.storage;
export const selectBanks = state => state.patches.banks;

// Pure function: which storage cap applies to an item.
// Exported on its own so loops (e.g. the inventory grid) can call it for many items.
export const getStorageLimit = (storage, itemName) => {
    if (ORE_DEFS[itemName]) {
        return storage["Ores"];
    }
    const ingredient = INGREDIENT_DEFS[itemName];
    if (ingredient?.isMachine && !ingredient?.isInserter) {
        return storage["Machines"];
    }
    if (ingredient) {
        return storage["Ingredients"];
    }
    return storage["Error"];
};

export const selectStorageLimit = (state, itemName) => getStorageLimit(state.storage, itemName);

// Is the patch's bank full for this item?
export const selectIsBankFull = (state, itemName) =>
    (state.patches.banks[itemName] || 0) >= selectStorageLimit(state, itemName);
