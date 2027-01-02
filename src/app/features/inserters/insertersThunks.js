// =====================================================================
// INSERTERS (Phase 7b): rules copied from the old InserterOnSite (D19)
//   - each type swings every 1 ÷ machineSpeed s; n inserters of a type swing n× faster;
//   - a swing carries min(what the inventory has, maxCarry);
//   - what to carry: see chooseLoad (D21: fuel first, best fuel, single slot, fill to 20%);
//   - a Burner Inserter burns 7 ÷ (fuelValue × 100) of its own fuel per delivery,
//     and with no fuel it takes one from the inventory into itself;
//   - stock minimums: inserters only take what is above the item's minimum (reserves slice),
//     both when feeding and when a Burner Inserter refuels itself (user's choice, 2026-12-16);
//   - electric inserters (stage 8.7) only work at a pole-connected location, at the power satisfaction;
//   - removing: the item in hand goes back to the inventory; the last one of a type
//     refunds its fuel, whole items only (Q7.2, as D18).
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { placeBack } from '../ghosts/ghostsSlice';
import { decrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import {
    placeInserter, takeInserter, changeInserterFuel, startSwing, advanceSwing, endSwing,
} from './insertersSlice';
import { feedTarget, deliver, inserterCap, whereOf } from './locations';
import { itemCount, changeInventory, unplaceUnit, refunder } from '../../inventory';
import { reserveOf } from '../reserves/reservesSlice';
import { isElectric, isPowered, electricSpeed } from '../power/consumers';
import { secondsToTicks } from '../../engine/constants';
import { INGREDIENT_DEFS } from '../../../data/items';
import { defOf, FUELS, FUELS_BEST_FIRST, fuelToBurn, loadedFuel } from '../machines/common';
import { INSERTER_FILL_FRACTION, INSERTERS_PER_UNIT_PER_BAND } from '../../../data/sites';

// Magazines, in items.js order (turret ammo, D53)
// Turret ammo: only what a Gun Turret fires (bullets, not shotgun shells)
const MAGAZINES = Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].slot === 'ammo' && INGREDIENT_DEFS[name].ammoCategory === INGREDIENT_DEFS['Gun Turret'].ammoCategory);

export const INSERTER_TYPES = Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].isInserter);

const EMPTY = { count: 0, fuel: {}, swing: null };
export const inserterGroup = (state, loc, type) => state.inserters[loc]?.[type] || EMPTY;

// Inserter bands (D55): 1 = Burner, Inserter, Fast, Stack; 2 = Long; 3 = Filter, Stack Filter.
export const bandOf = (type) => INGREDIENT_DEFS[type]?.inserterBand || 1;
export const INSERTER_BANDS = [...new Set(INSERTER_TYPES.map(bandOf))].sort();
// How many inserters of one band are placed at a location.
export const bandCount = (state, loc, band) => INSERTER_TYPES
    .filter(type => bandOf(type) === band)
    .reduce((sum, type) => sum + inserterGroup(state, loc, type).count, 0);

const isBurnerInserter = (type) => Boolean(INGREDIENT_DEFS[type]?.isBurner);

// Work for one swing: one unit per inserter per tick.
export const swingWork = (type) => secondsToTicks(1 / INGREDIENT_DEFS[type].machineSpeed);

// Per delivery (old deductFuel): Wood 0.035, Coal 0.0175.
const burnPerSwing = (fuelName) => 7 / (defOf(fuelName).fuelValue * 100);

// What an inserter may take from the inventory: everything above the player's minimum.
export const spareForAutomation = (state, item) => Math.max(0, itemCount(state, item) - reserveOf(state, item));

// Items already in inserters' hands heading for this location's input or fuel.
const inHand = (state, loc, target, item) =>
    Object.values(state.inserters[loc] || {}).reduce((sum, g) =>
        sum + (g.swing && g.swing.target === target && g.swing.item === item ? g.swing.amount : 0), 0);

// What the next swing should carry, or null. D21 (replaces the old input-first order, and
// fixes the old greedy-fuel bug: commits 68780c8, 2975267, 1c45971, da60d5d):
//   0. turret ammo first (D53, user's choice), where Gun Turrets are placed: the ammo type
//      already in the slot, or if it is empty the first magazine in items.js the inventory has.
//   1. fuel, if the machines need it: the fuel already in the slot (single slot), or,
//      if the slot is empty, the BEST fuel the inventory has (Coal), falling back to the next
//      best only if the inventory has none of it. Never a second fuel type.
//   2. then input; on a lab site, each science pack in data order (stage 9.2); on an
//      assembler site, each ingredient slot in recipe order (stage 10.4).
//   Both are topped up only to INSERTER_FILL_FRACTION (20%) of the limit, so the rest of
//   the inventory (e.g. Wood for repairs) stays with the player. An assembler slot fills to
//   20% of its own limit but never less than one craft (Q10.7), or a small site would stall.
// (The inserter's own fuel is checked before any of this, in inserterStep.)
const chooseLoad = (state, loc, type) => {
    const t = feedTarget(state, loc);
    if (!t) return null;
    const maxCarry = INGREDIENT_DEFS[type].maxCarry || 1;
    const carry = (item) => Math.min(spareForAutomation(state, item), maxCarry);

    if (t.ammo) {
        const handAmmo = MAGAZINES.find(m => inHand(state, loc, 'ammo', m) > 0);
        const occupant = t.ammo.item || handAmmo;
        const ammoFillTo = t.ammo.limit * INSERTER_FILL_FRACTION;
        for (const item of occupant ? [occupant] : MAGAZINES) {
            const n = carry(item);
            if (n < 1) continue;
            if (t.ammo.have + inHand(state, loc, 'ammo', item) + n <= ammoFillTo) return { target: 'ammo', item, amount: n };
            break;                                            // stocked enough: never a second type
        }
    }

    if (t.machines < 1) return null;
    const fillTo = t.limit * INSERTER_FILL_FRACTION;
    const fits = (current, target, item, n) => current + inHand(state, loc, target, item) + n <= fillTo;

    if (t.takesFuel) {
        const handFuel = FUELS.find(f => inHand(state, loc, 'fuel', f) > 0);
        const occupant = loadedFuel(t.fuel) || handFuel;
        for (const fuelName of occupant ? [occupant] : FUELS_BEST_FIRST) {
            const n = carry(fuelName);
            if (n < 1) continue;                              // none in the inventory: try the next best
            if (fits(t.fuel[fuelName] || 0, 'fuel', fuelName, n)) return { target: 'fuel', item: fuelName, amount: n };
            break;                                            // has fuel enough: never add another type
        }
    }
    if (t.inputName) {
        const n = carry(t.inputName);
        if (n >= 1 && fits(t.input, 'input', t.inputName, n)) return { target: 'input', item: t.inputName, amount: n };
    }
    for (const [pack, have] of Object.entries(t.packs || {})) {
        const n = carry(pack);
        if (n >= 1 && fits(have, 'packs', pack, n)) return { target: 'packs', item: pack, amount: n };
    }
    for (const [item, slot] of Object.entries(t.slots || {})) {
        const n = carry(item);
        const slotFillTo = Math.max(slot.limit * INSERTER_FILL_FRACTION, slot.perCraft);
        if (n >= 1 && slot.have + inHand(state, loc, 'slots', item) + n <= slotFillTo) {
            return { target: 'slots', item, amount: n };
        }
    }
    return null;
};

export const inserterStep = (loc, type) => (dispatch, getState) => {
    let g = inserterGroup(getState(), loc, type);
    if (g.count < 1) return;
    // Electric inserters do nothing off the network (Q8.8: no grace period).
    if (isElectric(type) && !isPowered(getState(), loc)) return;
    const speed = isElectric(type) ? electricSpeed(getState(), loc) : 1;

    if (g.swing) {
        dispatch(advanceSwing({ loc, type, speed }));
        g = inserterGroup(getState(), loc, type);
        if (g.swing.work < swingWork(type)) return;
        const { target, item, amount } = g.swing;
        if (target === 'self') {
            dispatch(changeInserterFuel({ loc, type, fuelName: item, amount }));
        } else {
            // Room was checked when the swing started; if a machine was removed meanwhile,
            // whatever no longer fits goes back to the inventory instead of vanishing.
            const t = feedTarget(getState(), loc);
            const slot = t?.slots?.[item];
            const ammoOk = target === 'ammo' && t?.ammo && (!t.ammo.item || t.ammo.item === item);
            const current = !t ? 0
                : target === 'ammo' ? (ammoOk ? t.ammo.have : Infinity)
                : target === 'input' ? t.input
                : target === 'packs' ? (t.packs?.[item] || 0)
                : target === 'slots' ? (slot?.have || 0)
                : (t.fuel[item] || 0);
            const limit = target === 'slots' ? (slot?.limit || 0)
                : target === 'ammo' ? (t?.ammo?.limit || 0)
                : t?.limit;
            const fits = t ? Math.max(0, Math.min(amount, Math.floor(limit - current))) : 0;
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
        // Out of fuel: refuel itself first (old 'self' insert), best fuel first (D21).
        const fuelName = FUELS_BEST_FIRST.find(f => spareForAutomation(state, f) >= 1);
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
    if (isElectric(type) && !isPowered(state, loc)) return 'fuelReq';   // no power: flashing red
    return '';
};

// ---------------------------------------------------------------------
// Attaching and removing
// ---------------------------------------------------------------------

export const addInserter = (loc, type) => (dispatch, getState) => {
    const state = getState();
    if (!INGREDIENT_DEFS[type]?.isInserter || !feedTarget(state, loc)) return;
    const band = bandOf(type);
    const cap = inserterCap(state, loc);
    if (bandCount(state, loc, band) >= cap) {
        dispatch(addAlert(`${whereOf(loc)} has room for ${cap} band-${band} inserters (${INSERTERS_PER_UNIT_PER_BAND} per fed unit).`));
        return;
    }
    if ((state.ingredients[type]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${type}s`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: type, amount: 1 }));
    dispatch(placeInserter({ loc, type }));   // capped per band (D55, above)
    dispatch(placeBack({ loc, type }));       // counts down a ghost badge (11.6c)
};

// { destroy: true } (stage 11.6b, D48): a swarm destroyed it; its held item (and, if it was
// the last, its fuel) is lost rather than refunded.
export const removeInserter = (loc, type, { destroy = false } = {}) => (dispatch, getState) => {
    const g = inserterGroup(getState(), loc, type);
    if (g.count < 1) return;
    const refund = refunder(destroy);
    if (g.swing) refund(dispatch, g.swing.item, g.swing.amount);   // the item in hand goes back
    dispatch(takeInserter({ loc, type }));
    unplaceUnit(dispatch, type, destroy);
    if (g.count === 1) {
        for (const [fuelName, amount] of Object.entries(g.fuel)) {
            refund(dispatch, fuelName, Math.floor(amount));   // part-burnt fraction lost (Q7.2)
            dispatch(changeInserterFuel({ loc, type, fuelName, amount: -amount }));
        }
    }
};
