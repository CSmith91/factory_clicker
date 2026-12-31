// =====================================================================
// PLACING DEFENCES (D53): Stone Walls and Gun Turrets go from their idle pool into a site's
// or patch's Defences section, like machines. A refused try dispatches only its alert, so
// the bulk buttons (repeatAction) work. Placing one counts down a ghost badge (11.6c).
// { destroy: true }: a swarm destroyed it, so you own one fewer and nothing comes back.
// =====================================================================
import { addAlert } from '../notifications/notificationsSlice';
import { placeBack } from '../ghosts/ghostsSlice';
import { decrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import { unplaceUnit } from '../../inventory';
import { changeDefence, placedDefence, DEFENCE_FIELD } from './defencesSlice';

export const DEFENCE_TYPES = Object.keys(DEFENCE_FIELD);

// Defences go on active sites and on patches
export const canDefend = (state, loc) => {
    const [kind, name] = loc.split(':');
    if (kind === 'patch') return true;
    return state.sites.list.some(site => site.id === Number(name) && site.status === 'active');
};

export const addDefence = (loc, type) => (dispatch, getState) => {
    const state = getState();
    if (!DEFENCE_FIELD[type] || !canDefend(state, loc)) return;
    if ((state.ingredients[type]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${type}s`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: type, amount: 1 }));
    dispatch(changeDefence({ loc, type, amount: 1 }));
    dispatch(placeBack({ loc, type }));
};

export const removeDefence = (loc, type, { destroy = false } = {}) => (dispatch, getState) => {
    if (placedDefence(getState(), loc, type) < 1) return;
    dispatch(changeDefence({ loc, type, amount: -1 }));
    unplaceUnit(dispatch, type, destroy);
};
