// =====================================================================
// INVENTORY HELPERS, shared by crafting, research, repairs and cheats.
//
// An item is either an ore (oresSlice) or an ingredient (ingredientsSlice).
// Machines (and Belt Lanes) also have an idle pool (idleCount), which moves with the count:
// a machine that is spent or refunded is an idle one.
// =====================================================================

import { incrementOreCount, decrementOreCount } from './features/ores/oresSlice';
import {
    incrementIngredientCount, decrementIngredientCount,
    incrementIngredientIdleCount, decrementIngredientIdleCount,
} from './features/ingredients/ingredientsSlice';
import { ORE_DEFS, INGREDIENT_DEFS } from '../data/items';

// How many of an item the player owns (0 for unknown items, e.g. "Red Science" before it exists).
// Items that are placed somewhere (machines, Belt, Pipe and Pole Lanes) keep an idle pool:
// `count` is how many you own, `idleCount` how many are free to place.
export const hasIdlePool = (name) => {
    const def = INGREDIENT_DEFS[name];
    return Boolean(def?.isMachine || def?.isBelt || def?.isPipeLane || def?.isPoleLane || def?.isEquipment || def?.isDefence);   // equipment: D47; defences: D53
};

export const itemCount = (state, name) =>
    (ORE_DEFS[name] ? state.ores[name]?.count : state.ingredients[name]?.count) || 0;

// Add (amount > 0) or remove (amount < 0) items. Never capped by storage.
export const changeInventory = (dispatch, name, amount) => {
    if (amount === 0) return;
    if (ORE_DEFS[name]) {
        dispatch(amount > 0
            ? incrementOreCount({ itemName: name, amount })
            : decrementOreCount({ itemName: name, amount: -amount }));
        return;
    }
    dispatch(amount > 0
        ? incrementIngredientCount({ itemName: name, amount })
        : decrementIngredientCount({ itemName: name, amount: -amount }));
    if (hasIdlePool(name)) {   // machines and lanes are placed from an idle pool
        dispatch(amount > 0
            ? incrementIngredientIdleCount({ itemName: name, amount })
            : decrementIngredientIdleCount({ itemName: name, amount: -amount }));
    }
};

// A placed machine leaves its site or patch (stage 11.6b, D48): taken off by hand it goes back
// to the idle pool; destroyed by a swarm it is gone, so you own one fewer (idle is unchanged).
export const unplaceUnit = (dispatch, name, destroy = false) => dispatch(destroy
    ? decrementIngredientCount({ itemName: name, amount: 1 })
    : incrementIngredientIdleCount({ itemName: name, amount: 1 }));

// What a removal hands back: everything when taken off by hand, nothing when destroyed (D48).
export const refunder = (destroy) => (destroy ? () => {} : changeInventory);

// Apply a whole map of changes, e.g. changeAll(dispatch, { Stone: 5 }, -1) to spend 5 Stone.
export const changeAll = (dispatch, map, sign) => {
    for (const [name, amount] of Object.entries(map)) changeInventory(dispatch, name, sign * amount);
};
