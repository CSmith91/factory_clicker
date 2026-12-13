// =====================================================================
// THE BELT BUS (Phase 7c, D19). Rules from the old Bus.jsx unless noted:
//   - a lane is cleared once (cost and +30 Wood from src/data/bus.js; the Wood counts
//     as harvested, as in the old handleBeltUnlock), in lane order;
//   - a cleared lane holds one Belt Lane item; its speed is its belt's beltSpeed
//     (Transport Belt 1.875 items/s);
//   - a lane carries ONE item at a time from its origin bank to the inventory, and only
//     picks one up if the inventory will have room (the old checkLane);
//   - NEW (D19): one shared bus; each lane picks its origin (any patch bank or site
//     output bank), several lanes may share one, and re-routing keeps the item on the belt.
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { incrementHarvested } from '../ores/oresSlice';
import { decrementIngredientIdleCount, incrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import { incrementBankCount } from '../patches/patchesSlice';
import { changeOutput } from '../sites/sitesSlice';
import {
    markLaneClear, setLaneBelt, setLaneOrigin, startTrip, advanceTrip, endTrip, resetCarry,
} from './busSlice';
import { itemCount, changeInventory, changeAll } from '../../inventory';
import { TICKS_PER_SECOND } from '../../engine/constants';
import { getStorageLimit, selectIncoming } from '../../selectors';
import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';
import { BUS_LANES } from '../../../data/bus';

export const BELT_TYPES = Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].isBelt);

const laneOf = (state, no) => state.bus.lanes.find(l => l.no === no);
export const laneDef = (no) => BUS_LANES.find(l => l.no === no);

// Items per second for a lane with this Belt Lane on it.
export const laneSpeed = (belt) => INGREDIENT_DEFS[INGREDIENT_DEFS[belt].beltOf].beltSpeed;

// ---------------------------------------------------------------------
// Origins: every bank a lane can take from
// ---------------------------------------------------------------------

// [{ key: 'patch:Stone', label: 'Stone patch' }, { key: 'site:1', label: 'Site #1 (Iron Plate)' }, …]
export const originList = (state) => [
    ...Object.keys(ORE_DEFS)
        .filter(ore => state.ores[ore]?.unlocked)
        .map(ore => ({ key: `patch:${ore}`, label: `${ore} patch` })),
    ...state.sites.list
        .filter(site => site.status === 'active')
        .map(site => ({ key: `site:${site.id}`, label: `Site #${site.id} (${site.recipeId || site.machineType})` })),
];

const parse = (origin) => {
    const [kind, ...rest] = origin.split(':');
    return { kind, name: rest.join(':') };
};

// What the origin has waiting: { item, count } or null.
// A site bank may hold leftovers from an earlier recipe: its current recipe goes first.
export const waitingAt = (state, origin) => {
    if (!origin) return null;
    const { kind, name } = parse(origin);
    if (kind === 'patch') {
        const count = state.patches.banks[name] || 0;
        return count > 0 ? { item: name, count } : null;
    }
    const site = state.sites.list.find(s => s.id === Number(name));
    if (!site) return null;
    const items = [site.recipeId, ...Object.keys(site.output)].filter(Boolean);
    const item = items.find(i => (site.output[i] || 0) > 0);
    return item ? { item, count: site.output[item] } : null;
};

const takeFrom = (dispatch, origin, item) => {
    const { kind, name } = parse(origin);
    if (kind === 'patch') dispatch(incrementBankCount({ itemName: item, amount: -1 }));
    else dispatch(changeOutput({ siteId: Number(name), itemName: item, amount: -1 }));
};

const onBelts = (state, item) => state.bus.lanes.filter(l => l.trip?.item === item).length;

// Will the inventory have room for one more, counting the craft queue and items already on belts?
const inventoryHasRoom = (state, item) =>
    itemCount(state, item) + (selectIncoming(state)[item] || 0) + onBelts(state, item) + 1
        <= getStorageLimit(state.storage, item);

// ---------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------

// The lane that can be cleared next: the lowest unlocked lane not yet clear.
export const nextLaneToClear = (state) => state.bus.lanes.find(l => l.unlocked && !l.clear)?.no ?? null;

export const clearLane = (no) => (dispatch, getState) => {
    const state = getState();
    if (nextLaneToClear(state) !== no) return;
    const { cost, gain } = laneDef(no);
    if (!Object.entries(cost).every(([item, n]) => itemCount(state, item) >= n)) {
        dispatch(addAlert('Not enough resources to clear this lane.'));
        return;
    }
    changeAll(dispatch, cost, -1);
    changeAll(dispatch, gain, +1);
    if (gain.Wood) dispatch(incrementHarvested({ itemName: 'Wood', amount: gain.Wood }));
    dispatch(markLaneClear(no));
};

export const placeBelt = (no, belt) => (dispatch, getState) => {
    const state = getState();
    const l = laneOf(state, no);
    if (!l?.clear || l.belt || !INGREDIENT_DEFS[belt]?.isBelt) return;
    if ((state.ingredients[belt]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${belt}s`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: belt, amount: 1 }));
    dispatch(setLaneBelt({ no, belt }));
};

// Taking the belt off: the item on it is delivered at once, so nothing is lost.
export const removeBelt = (no) => (dispatch, getState) => {
    const l = laneOf(getState(), no);
    if (!l?.belt) return;
    if (l.trip) changeInventory(dispatch, l.trip.item, 1);
    dispatch(endTrip({ no, keepCarry: false }));
    dispatch(incrementIngredientIdleCount({ itemName: l.belt, amount: 1 }));
    dispatch(setLaneBelt({ no, belt: null }));
};

// Any time (D19): the item already on the belt still arrives.
export const setOrigin = (no, origin) => (dispatch) => {
    dispatch(setLaneOrigin({ no, origin: origin || null }));
};

// ---------------------------------------------------------------------
// Tick step 6
// ---------------------------------------------------------------------

export const laneStep = (no) => (dispatch, getState) => {
    let l = laneOf(getState(), no);
    if (!l.belt) return;

    if (l.trip) {
        dispatch(advanceTrip({ no, step: laneSpeed(l.belt) / TICKS_PER_SECOND }));
        l = laneOf(getState(), no);
        if (l.trip.progress < 1) return;
        changeInventory(dispatch, l.trip.item, 1);
        dispatch(endTrip({ no, keepCarry: true }));
    }

    const state = getState();
    l = laneOf(state, no);
    const waiting = waitingAt(state, l.origin);
    if (!waiting || !inventoryHasRoom(state, waiting.item)) {
        dispatch(resetCarry(no));
        return;
    }
    takeFrom(dispatch, l.origin, waiting.item);
    dispatch(startTrip({ no, item: waiting.item }));
};

export const advanceBus = () => (dispatch, getState) => {
    for (const l of getState().bus.lanes) dispatch(laneStep(l.no));
};
