// =====================================================================
// PLACING DEFENCES (D53): Stone Walls and Gun Turrets go from their idle pool into a site's
// or patch's Defences section, like machines. A refused try dispatches only its alert, so
// the bulk buttons (repeatAction) work. Placing one counts down a ghost badge (11.6c).
// { destroy: true }: a swarm destroyed it, so you own one fewer and nothing comes back.
//
// Turret ammo (step 3): one magazine slot per place, shared by its turrets, holding
// turrets x TURRET_AMMO_PER_TURRET magazines of one type. Loaded by hand here, or by
// inserters (insertersThunks chooseLoad, ammo first). Like the player's slot, only whole
// magazines come out; the last turret taken off refunds them (as the last inserter refunds
// its fuel, Q7.2), and a destroyed last turret loses them.
// =====================================================================
import { addAlert } from '../notifications/notificationsSlice';
import { placeBack } from '../ghosts/ghostsSlice';
import { decrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import { unplaceUnit, changeInventory, itemCount, refunder } from '../../inventory';
import {
    changeDefence, placedDefence, defencesAt, addTurretMagazines, removeTurretMagazines, DEFENCE_FIELD,
} from './defencesSlice';
import { magazineSize, unloadable, firesAmmo, ammoNames } from '../player/playerThunks';
import { INGREDIENT_DEFS } from '../../../data/items';
import { TURRET_AMMO_PER_TURRET } from '../../../data/enemies';

export const DEFENCE_TYPES = Object.keys(DEFENCE_FIELD);
export const TURRET = 'Gun Turret';

// Magazines the place's turret ammo slot holds
export const turretAmmoLimit = (state, loc) => placedDefence(state, loc, TURRET) * TURRET_AMMO_PER_TURRET;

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
    const state = getState();
    const placed = placedDefence(state, loc, type);
    if (placed < 1) return;
    const { ammo } = defencesAt(state, loc);
    if (type === TURRET && placed === 1 && ammo.count > 0) {
        refunder(destroy)(dispatch, ammo.item, unloadable(ammo));   // a part-fired magazine is lost
        dispatch(removeTurretMagazines({ loc, amount: ammo.count }));
    }
    dispatch(changeDefence({ loc, type, amount: -1 }));
    unplaceUnit(dispatch, type, destroy);
};

export const loadTurretAmmo = (loc, item) => (dispatch, getState) => {
    const state = getState();
    if (INGREDIENT_DEFS[item]?.slot !== 'ammo') return;
    if (!firesAmmo(TURRET, item)) {
        dispatch(addAlert(`Gun Turrets fire ${ammoNames(TURRET)}.`));
        return;
    }
    const { ammo } = defencesAt(state, loc);
    if (ammo.item && ammo.item !== item) {   // one ammo type at a time
        dispatch(addAlert(`The turrets here hold ${ammo.item}. Use them up or take them out first.`));
        return;
    }
    if (itemCount(state, item) < 1) {
        dispatch(addAlert(`Not enough ${item}`));
        return;
    }
    if (ammo.count >= turretAmmoLimit(state, loc)) {
        dispatch(addAlert(`Cannot add more ${item}, limit reached.`));
        return;
    }
    changeInventory(dispatch, item, -1);
    dispatch(addTurretMagazines({ loc, item, amount: 1, magazineSize: magazineSize(item) }));
};

// Refunds are never capped by storage (D15).
export const unloadTurretAmmo = (loc, item) => (dispatch, getState) => {
    const { ammo } = defencesAt(getState(), loc);
    if (ammo.item !== item || unloadable(ammo) < 1) return;
    dispatch(removeTurretMagazines({ loc, amount: 1 }));
    changeInventory(dispatch, item, 1);
};
