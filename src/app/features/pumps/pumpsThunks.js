// =====================================================================
// PUMPS ON FLUID PATCHES (Phase 8 stage 8.3)
//   - a pump type is a machine with fluidOut and no fluidIn (the Offshore Pump);
//     the fluid it pumps is its fluidOut key, so no extra data flag is needed;
//   - placed from the idle pool, like drills; no power or fuel (Q8.10), no cap;
//   - supply = Σ pumps × fluidOut rate; spare = supply − draw.
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { placeBack } from '../ghosts/ghostsSlice';
import { decrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import { unplaceUnit } from '../../inventory';
import { placePump, takePump } from './pumpsSlice';
import { INGREDIENT_DEFS } from '../../../data/items';

export const PUMP_TYPES = Object.keys(INGREDIENT_DEFS)
    .filter(name => INGREDIENT_DEFS[name].isMachine && INGREDIENT_DEFS[name].fluidOut && !INGREDIENT_DEFS[name].fluidIn);

// Units per second one pump of this type gives of this fluid (0 if it can't pump it)
export const pumpRate = (type, fluid) => INGREDIENT_DEFS[type]?.fluidOut?.[fluid] || 0;

export const pumpTypesFor = (fluid) => PUMP_TYPES.filter(type => pumpRate(type, fluid) > 0);

export const pumpCount = (state, fluid, type) => state.pumps[fluid]?.[type] || 0;

export const fluidSupply = (state, fluid) =>
    Object.entries(state.pumps[fluid] || {}).reduce((sum, [type, n]) => sum + n * pumpRate(type, fluid), 0);

// What connected machines take, in units/s: Water is drawn by boilers, as worked out by
// the power balance each tick (stage 8.6). Nothing else draws fluid yet.
export const fluidDraw = (state, fluid) => (fluid === 'Water' ? state.power?.waterDraw || 0 : 0);

export const spareFluid = (state, fluid) => fluidSupply(state, fluid) - fluidDraw(state, fluid);

// How full to draw the patch's gauge: spare ÷ pump capacity, 0–1 (0 with no pumps).
export const gaugeFraction = (spare, supply) => (supply > 0 ? Math.min(1, Math.max(0, spare / supply)) : 0);
export const spareFraction = (state, fluid) => gaugeFraction(spareFluid(state, fluid), fluidSupply(state, fluid));

export const addPump = (fluid, type) => (dispatch, getState) => {
    if (pumpRate(type, fluid) <= 0) return;
    if ((getState().ingredients[type]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${type}s`));   // same wording as drills
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: type, amount: 1 }));
    dispatch(placePump({ fluid, type }));
    dispatch(placeBack({ loc: `patch:${fluid}`, type }));   // counts down a ghost badge (11.6c)
};

// { destroy: true } (stage 11.6b, D48): a swarm destroyed it.
export const removePump = (fluid, type, { destroy = false } = {}) => (dispatch, getState) => {
    if (pumpCount(getState(), fluid, type) < 1) return;
    dispatch(takePump({ fluid, type }));
    unplaceUnit(dispatch, type, destroy);
};
