// =====================================================================
// INSERTERS (Phase 7b): rules copied from the old InserterOnSite (D19)
//   - each type swings every 1 ÷ machineSpeed s; n inserters of a type swing n× faster;
//   - a swing carries min(what the inventory has, maxCarry);
//   - input first; if there is no room or none in the inventory, fuel. Fuel prefers the
//     fuel the machines already hold most of, then any other (old getActiveFuel);
//   - a Burner Inserter burns 7 ÷ (fuelValue × 100) of its own fuel per delivery,
//     and with no fuel it takes one from the inventory into itself;
//   - electric inserters need nothing until Phase 9 (power);
//   - removing: the item in hand goes back to the inventory; the last one of a type
//     refunds its fuel, whole items only (Q7.2, as D18).
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { decrementIngredientIdleCount, incrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import {
    placeInserter, takeInserter, changeInserterFuel, startSwing, advanceSwing, endSwing,
} from './insertersSlice';
import { feedTarget, deliver } from './locations';
import { itemCount, changeInventory } from '../../inventory';
import { secondsToTicks } from '../../engine/constants';
import { INGREDIENT_DEFS } from '../../../data/items';
import { defOf, FUELS, fuelToBurn } from '../machines/common';

export const INSERTER_TYPES = Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].isInserter);

const EMPTY = { count: 0, fuel: {}, swing: null };
export const inserterGroup = (state, loc, type) => state.inserters[loc]?.[type] || EMPTY;

const isBurnerInserter = (type) => Boolean(INGREDIENT_DEFS[type]?.isBurner);

// Work for one swing: one unit per inserter per tick.
export const swingWork = (type) => secondsToTicks(1 / INGREDIENT_DEFS[type].machineSpeed);

// Per delivery (old deductFuel): Wood 0.035, Coal 0.0175.
const burnPerSwing = (fuelName) => 7 / (defOf(fuelName).fuelValue * 100);

// Items already in inserters' hands heading for this location's input or fuel.
const inHand = (state, loc, target, item) =>
    Object.values(state.inserters[loc] || {}).reduce((sum, g) =>
        sum + (g.swing && g.swing.target === target && g.swing.item === item ? g.swing.amount : 0), 0);

// What the next swing should carry, or null.
const chooseLoad = (state, loc, type) => {
    const t = feedTarget(state, loc);
    if (!t || t.machines < 1) return null;
    const maxCarry = INGREDIENT_DEFS[type].maxCarry || 1;
    const room = (current, target, item) => t.limit - current - inHand(state, loc, target, item);
    const carry = (item) => Math.min(itemCount(state, item), maxCarry);

    if (t.inputName && carry(t.inputName) >= 1 && room(t.input, 'input', t.inputName) >= carry(t.inputName)) {
        return { target: 'input', item: t.inputName, amount: carry(t.inputName) };
    }
    if (!t.takesFuel) return null;
    // The "active" fuel (most loaded; ties go to data order) first, then the others in data order.
    const active = FUELS.reduce((best, f) => ((t.fuel[f] || 0) > (t.fuel[best] || 0) ? f : best), FUELS[0]);
    for (const fuelName of [active, ...FUELS.filter(f => f !== active)]) {
        const n = carry(fuelName);
        if (n >= 1 && room(t.fuel[fuelName] || 0, 'fuel', fuelName) >= n) {
            return { target: 'fuel', item: fuelName, amount: n };
        }
    }
    return null;
};

export const inserterStep = (loc, type) => (dispatch, getState) => {
    let g = inserterGroup(getState(), loc, type);
    if (g.count < 1) return;

    if (g.swing) {
        dispatch(advanceSwing({ loc, type }));
        g = inserterGroup(getState(), loc, type);
        if (g.swing.work < swingWork(type)) return;
        const { target, item, amount } = g.swing;
        if (target === 'self') {
            dispatch(changeInserterFuel({ loc, type, fuelName: item, amount }));
        } else {
            // Room was checked when the swing started; if a machine was removed meanwhile,
            // whatever no longer fits goes back to the inventory instead of vanishing.
            const t = feedTarget(getState(), loc);
            const current = t ? (target === 'input' ? t.input : (t.fuel[item] || 0)) : 0;
            const fits = t ? Math.max(0, Math.min(amount, Math.floor(t.limit - current))) : 0;
            if (fits > 0) deliver(dispatch, loc, target, item, fits);
            changeInventory(dispatch, item, amount - fits);
            if (isBurnerInserter(type)) {
                const fuelName = fuelToBurn(g.fuel);
                if (fuelName) dispatch(changeInserterFuel({ loc, type, fuelName, amount: -burnPerSwing(fuelName) }));
            }
        }
        dispatch(endSwing({ loc, type }));
    }

    // Start the next swing.
    const state = getState();
    g = inserterGroup(state, loc, type);
    if (isBurnerInserter(type) && !fuelToBurn(g.fuel)) {
        // Out of fuel: take one fuel item from the inventory into itself (old 'self' insert).
        const fuelName = FUELS.find(f => itemCount(state, f) >= 1);
        if (!fuelName) return;
        changeInventory(dispatch, fuelName, -1);
        dispatch(startSwing({ loc, type, target: 'self', item: fuelName, amount: 1 }));
        return;
    }
    const load = chooseLoad(state, loc, type);
    if (!load) return;
    changeInventory(dispatch, load.item, -load.amount);
    dispatch(startSwing({ loc, type, ...load }));
};

export const advanceInserters = () => (dispatch, getState) => {
    for (const [loc, groups] of Object.entries(getState().inserters)) {
        for (const type of Object.keys(groups)) dispatch(inserterStep(loc, type));
    }
};

// For the UI: 'self' (refuelling itself), 'active' (carrying), 'fuelReq' (burner with no fuel anywhere), '' (idle).
export const inserterStatus = (state, loc, type) => {
    const g = inserterGroup(state, loc, type);
    if (g.count < 1) return '';
    if (g.swing) return g.swing.target === 'self' ? 'self' : 'active';
    if (isBurnerInserter(type) && !fuelToBurn(g.fuel)) return 'fuelReq';
    return '';
};

// ---------------------------------------------------------------------
// Attaching and removing
// ---------------------------------------------------------------------

export const addInserter = (loc, type) => (dispatch, getState) => {
    const state = getState();
    if (!INGREDIENT_DEFS[type]?.isInserter || !feedTarget(state, loc)) return;
    if ((state.ingredients[type]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${type}s`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: type, amount: 1 }));
    dispatch(placeInserter({ loc, type }));   // no cap per location (D19)
};

export const removeInserter = (loc, type) => (dispatch, getState) => {
    const g = inserterGroup(getState(), loc, type);
    if (g.count < 1) return;
    if (g.swing) changeInventory(dispatch, g.swing.item, g.swing.amount);   // the item in hand goes back
    dispatch(takeInserter({ loc, type }));
    dispatch(incrementIngredientIdleCount({ itemName: type, amount: 1 }));
    if (g.count === 1) {
        for (const [fuelName, amount] of Object.entries(g.fuel)) {
            changeInventory(dispatch, fuelName, Math.floor(amount));   // part-burnt fraction lost (Q7.2)
            dispatch(changeInserterFuel({ loc, type, fuelName, amount: -amount }));
        }
    }
};
