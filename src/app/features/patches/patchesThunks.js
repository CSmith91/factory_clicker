// Thunks for resource patches (replaces hooks/useSiteHelpers.js).
//
// A thunk is an action that can read the whole store (getState) and dispatch several
// slice actions. "Mine one ore" touches tools, ores AND patches, so it can't live
// inside any single slice.
// It also reads the state as it is *now*. The old hook used values captured
// when the component rendered, so a timer firing later could act on out-of-date
// numbers (a "stale closure").

import { addAlert } from '../notifications/notificationsSlice';
import { incrementOreCount, incrementHarvested, decrementPatchSize } from '../ores/oresSlice';
import { incrementIngredientCount } from '../ingredients/ingredientsSlice';
import { decrementDurability } from '../tools/toolsSlice';
import { incrementBankCount, setBankCount, startMiningAction } from './patchesSlice';
import { secondsToTicks } from '../../engine/constants';
import { getStorageLimit, selectToolWear, selectIncoming, selectPatchMineTime, selectAnySiteBlocked, selectPatchReserved } from '../../selectors';
import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';

// Move what's waiting in a patch's bank into the inventory (the player clicks the bank tile).
// If the inventory can't take it all, it takes what fits and the rest stays in the bank.
export const bankItem = (itemName) => (dispatch, getState) => {
    const state = getState();
    const currentCount = state.patches.banks[itemName] || 0;
    const isOre = Boolean(ORE_DEFS[itemName]);

    if (!isOre && !INGREDIENT_DEFS[itemName]) {
        console.error(`${itemName} not found.`);
        return;
    }

    const item = isOre ? state.ores[itemName] : state.ingredients[itemName];
    const storageLimit = getStorageLimit(state.storage, itemName);
    const incoming = selectIncoming(state)[itemName] || 0;   // space the craft queue has reserved

    if (item.count + incoming >= storageLimit) {
        dispatch(addAlert(`${itemName} is full.`));
        return;
    }

    let countToAdd;
    if (item.count + currentCount + incoming > storageLimit) {
        countToAdd = storageLimit - item.count - incoming;   // partial: only what fits
    } else if (currentCount > 0) {
        countToAdd = currentCount;                                 // everything
    } else {
        return;                                                    // nothing waiting
    }

    if (isOre) {
        dispatch(incrementOreCount({ itemName, amount: countToAdd }));
    } else {
        dispatch(incrementIngredientCount({ itemName, amount: countToAdd }));
    }
    dispatch(setBankCount({ itemName, value: currentCount - countToAdd }));
};

// Add mined items to a patch's bank.
// source: 'manual' (the player clicked "Get X"), 'machine' (a drill), or undefined (no checks).
// Manual mining needs a working tool (Axe for Wood, Pickaxe otherwise) and wears it down.
export const addToBank = (itemName, amount, source) => (dispatch, getState) => {
    const state = getState();

    if (source) {
        if (state.patches.banks[itemName] >= getStorageLimit(state.storage, itemName)) {
            if (source === 'manual') {
                dispatch(addAlert(`Storage is full. You cannot mine ${itemName}.`));
            }
            return;
        }

        const toolName = itemName === 'Wood' ? 'Axe' : 'Pickaxe';
        const tool = state.tools[toolName];
        if (!tool || (source === 'manual' && tool.durability <= 0)) {
            dispatch(addAlert(`Your ${toolName} is broken. You cannot mine ${itemName}.`));
            return;
        }

        if (source === 'manual') {
            dispatch(decrementDurability({ toolName, amount: selectToolWear(state, toolName) }));   // × corrodeRate in the reducer
        }
        dispatch(decrementPatchSize({ itemName, amount: 1 }));   // only ores with a patch are affected
        dispatch(incrementHarvested({ itemName, amount: 1 }));   // only items that track `harvested` (Wood)
    }

    dispatch(incrementBankCount({ itemName, amount }));
};

// The player clicks "Get X": start a manual mine. The tick engine (simulateTick) advances it,
// and when it completes it calls addToBank(itemName, 1, 'manual').
// Does nothing if that ore is already being mined, or if its bank has no room
// (a mine in progress counts as reserving one space).
export const startMining = (itemName) => (dispatch, getState) => {
    const state = getState();
    if (state.patches.mining[itemName]) return;
    if (itemName === 'Wood' && selectAnySiteBlocked(state)) return;   // D7: no Wood patch until the trees are cleared
    const toolName = itemName === 'Wood' ? 'Axe' : 'Pickaxe';
    if (state.tools[toolName]?.durability <= 0) return;   // broken tool: nothing starts (the button is inert too)

    const banked = state.patches.banks[itemName] || 0;
    if (banked + selectPatchReserved(state, itemName) + 1 > getStorageLimit(state.storage, itemName)) return;   // drills running here have reserved space

    const ticksNeeded = secondsToTicks(selectPatchMineTime(state, itemName));   // base time × research upgrades (× 2 for Find Wood, D7)
    dispatch(startMiningAction({ itemName, ticksNeeded }));
};
