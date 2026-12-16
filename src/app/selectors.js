import { createSelector } from '@reduxjs/toolkit';
import { ORE_DEFS, INGREDIENT_DEFS } from '../data/items';
import { RESEARCH_DEFS } from '../data/research';
import { TOOL_DEFS } from '../data/tools';
import { BASE_MACHINES_PER_SITE, BASE_PIPE_LANES_PER_POWER_SITE, BASE_POLE_LANES_PER_CONNECTION, FIND_WOOD_TIME_MULTIPLIER } from '../data/sites';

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
    if (ingredient?.isBelt || ingredient?.isPipeLane || ingredient?.isPoleLane) {
        return ingredient.max;   // Belt Lanes: at most `max` owned per tier (D19, old networks.max); Pipe (8.5) and Pole (8.7) Lanes too
    }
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

// ---------------------------------------------------------------------
// Crafting (Phase 4; replaces the old `tempCount` field)
// What the hand-craft queue will still hand to the player, per item:
// products not yet delivered, plus each job's surplus.
// Storage checks count this as "already on its way", so the queue can't
// overfill a store. It is worked out from the queue, never stored, so it
// can't drift out of step (the old tempCount could, see LEGACY_CODE).
// ---------------------------------------------------------------------
export const selectIncoming = createSelector([state => state.craftQueue.jobs], jobs => {
    const incoming = {};
    for (const job of jobs) {
        const mult = INGREDIENT_DEFS[job.product]?.multiplier || 1;
        incoming[job.product] = (incoming[job.product] || 0) + (job.units - job.delivered) * mult;
        for (const [name, amount] of Object.entries(job.surplus)) {
            incoming[name] = (incoming[name] || 0) + amount;
        }
    }
    return incoming;
});

// ---------------------------------------------------------------------
// Modifiers (Phase 5, note N5.1): base value from src/data × upgrades from state
// ---------------------------------------------------------------------
// Effective hand-mining time of an ore, in seconds.
export const selectMineTime = (state, oreName) =>
    ORE_DEFS[oreName].craftTime * (state.modifiers.mineTime[oreName] ?? 1);

// ---------------------------------------------------------------------
// Sites (Phase 6)
// ---------------------------------------------------------------------
// D7: while any site is still blocked by trees, the Wood patch is hidden.
export const selectAnySiteBlocked = state => state.sites.list.some(site => site.status === 'blocked');

// Most machines a site can hold (D18). The user plans to make this upgradeable:
// when that research exists, apply its modifier HERE, so every check picks it up.
export const selectSiteMachineCap = () => BASE_MACHINES_PER_SITE;

// Pipe Lanes a Power site needs to take water (Q8.12). Expansion raises it in stage 8.9.
export const selectPipeLanesNeeded = () => BASE_PIPE_LANES_PER_POWER_SITE;

// Pole Lanes a patch or site needs to take power (Q8.14). Expansion raises it in stage 8.9.
export const selectPoleLanesNeeded = () => BASE_POLE_LANES_PER_CONNECTION;

// Hand-mining time from the patch, in seconds. Wood comes back as "Find Wood"
// at twice its time once the trees are cleared (D7).
export const selectPatchMineTime = (state, oreName) =>
    selectMineTime(state, oreName) * (oreName === 'Wood' ? FIND_WOOD_TIME_MULTIPLIER : 1);

// ---------------------------------------------------------------------
// Drills (Phase 7a)
// Space in a patch bank already promised: drill cycles running there (except Coal drills
// feeding themselves) plus a hand-mine in progress. Replaces the old pendingMachineOutput,
// worked out from state so it can't drift.
// ---------------------------------------------------------------------
export const selectPatchReserved = (state, ore) => {
    let reserved = state.patches.mining[ore] ? 1 : 0;
    for (const g of Object.values(state.drills[ore] || {})) {
        if (g.cycle && !g.cycle.selfFeed) reserved += 1;
    }
    return reserved;
};
