// =====================================================================
// BELT LANES as attachments (stage 8.8, Q8.15; replaces the 8-lane bus of Phase 7c)
//   - attached from the idle pool onto a patch or site, like Pipe and Pole Lanes;
//   - they STACK: a location's carry rate is the sum of its lanes' belt speeds
//     (Belt Lane 1.875/s, Fast 3.75/s, Express 5.625/s: beltSpeed of the lane's beltOf belt);
//   - where (user's answer): any location with a bankable resource. Patches whose ore has
//     canBus (so not Wood or Water), and active furnace sites (their output bank).
//     Assemblers join in Phase 10; Power sites and Labs never do;
//   - no lane clearing (OQ4 closed): attaching is the only cost;
//   - per site distance (8.9, Q8.16c): a row-r location carries nothing until it has
//     r Belt Lanes (selectBeltLanesNeeded); every lane still adds its speed.
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { decrementIngredientIdleCount, incrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import { incrementBankCount } from '../patches/patchesSlice';
import { changeOutput } from '../sites/sitesSlice';
import { attach, detach } from '../attachments/attachmentsSlice';
import { setBeltProgress } from './beltsSlice';
import { itemCount, changeInventory } from '../../inventory';
import { TICKS_PER_SECOND } from '../../engine/constants';
import { getStorageLimit, selectIncoming, selectBeltLanesNeeded } from '../../selectors';
import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';

export const BELT_TYPES = Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].isBelt);

// Site purposes with an output bank a belt can carry from. 'assembler' joins in Phase 10.
const BELT_PURPOSES = ['furnace'];

// Items per second one lane of this type carries.
export const beltSpeed = (type) => INGREDIENT_DEFS[INGREDIENT_DEFS[type].beltOf].beltSpeed;

const parse = (loc) => {
    const [kind, ...rest] = loc.split(':');
    return { kind, name: rest.join(':') };
};

const siteAt = (state, name) => state.sites.list.find(s => s.id === Number(name));

// Can a Belt Lane go here? 'patch:Stone' or 'site:2'.
export const beltTarget = (state, loc) => {
    const { kind, name } = parse(loc);
    if (kind === 'patch') return Boolean(ORE_DEFS[name]?.canBus && state.ores[name]?.unlocked);
    const site = siteAt(state, name);
    return site?.status === 'active' && BELT_PURPOSES.includes(site.purpose);
};

const lanesAt = (state, loc, type) => state.attachments[loc]?.[type] || 0;

// All Belt Lanes attached here, of every tier.
export const beltLanesAt = (state, loc) => BELT_TYPES.reduce((sum, type) => sum + lanesAt(state, loc, type), 0);

// Is the location connected: at least as many Belt Lanes as its row needs?
export const beltConnected = (state, loc) => beltLanesAt(state, loc) >= selectBeltLanesNeeded(state, loc);

// Items per second carried from this location: every attached lane adds its speed,
// but only once the location has the lanes its row needs.
export const beltRate = (state, loc) => (!beltConnected(state, loc) ? 0 :
    BELT_TYPES.reduce((sum, type) => sum + lanesAt(state, loc, type) * beltSpeed(type), 0));

// ---------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------

export const attachBeltLane = (loc, type) => (dispatch, getState) => {
    const state = getState();
    if (!BELT_TYPES.includes(type) || !beltTarget(state, loc)) return;
    if ((state.ingredients[type]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${type}s`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: type, amount: 1 }));
    dispatch(attach({ loc, type }));
};

// Allowed even when the location no longer qualifies, so a belt is never stuck.
export const detachBeltLane = (loc, type) => (dispatch, getState) => {
    if (lanesAt(getState(), loc, type) < 1) return;
    dispatch(detach({ loc, type }));
    dispatch(incrementIngredientIdleCount({ itemName: type, amount: 1 }));
};

// ---------------------------------------------------------------------
// Tick step 6
// ---------------------------------------------------------------------

// What the location has waiting: { item, count } or null.
// A site bank may hold leftovers from an earlier recipe: its current recipe goes first.
export const waitingAt = (state, loc) => {
    const { kind, name } = parse(loc);
    if (kind === 'patch') {
        const count = state.patches.banks[name] || 0;
        return count > 0 ? { item: name, count } : null;
    }
    const site = siteAt(state, name);
    if (!site) return null;
    const items = [site.recipeId, ...Object.keys(site.output)].filter(Boolean);
    const item = items.find(i => (site.output[i] || 0) > 0);
    return item ? { item, count: site.output[item] } : null;
};

const takeFrom = (dispatch, loc, item) => {
    const { kind, name } = parse(loc);
    if (kind === 'patch') dispatch(incrementBankCount({ itemName: item, amount: -1 }));
    else dispatch(changeOutput({ siteId: Number(name), itemName: item, amount: -1 }));
};

// Room for one more, counting what the craft queue will return (as the old checkLane).
const inventoryHasRoom = (state, item) =>
    itemCount(state, item) + (selectIncoming(state)[item] || 0) + 1 <= getStorageLimit(state.storage, item);

export const beltStep = (loc) => (dispatch, getState) => {
    let state = getState();
    const rate = beltTarget(state, loc) ? beltRate(state, loc) : 0;
    if (rate <= 0) {
        dispatch(setBeltProgress({ loc, progress: 0 }));
        return;
    }
    let progress = (state.belts.progress[loc] || 0) + rate / TICKS_PER_SECOND;
    while (progress >= 1) {
        const waiting = waitingAt(state, loc);
        if (!waiting || !inventoryHasRoom(state, waiting.item)) {
            progress = 0;          // nothing to carry: the belt doesn't bank up speed (old resetCarry)
            break;
        }
        takeFrom(dispatch, loc, waiting.item);
        changeInventory(dispatch, waiting.item, 1);
        progress -= 1;
        state = getState();
    }
    // Part-way through an item with nothing behind it: start again once something arrives.
    if (progress > 0 && !waitingAt(state, loc)) progress = 0;
    dispatch(setBeltProgress({ loc, progress }));
};

export const advanceBelts = () => (dispatch, getState) => {
    const state = getState();
    const locs = new Set([...Object.keys(state.attachments), ...Object.keys(state.belts.progress)]);
    for (const loc of locs) dispatch(beltStep(loc));
};
