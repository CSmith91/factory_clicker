// =====================================================================
// PLAYER KIT ACTIONS (stage 11.5+, D47)
//
//   equip(item) / unequip(item)        armour or weapon, between its idle pool and its slot
//   loadAmmo(item) / unloadAmmo(item)  one magazine between the inventory and the ammo slot
//
// Like every other add/remove action, each checks first and, when refused, dispatches only
// its alert. That is what lets the ammo row's [+5] / [−5] reuse them (repeatAction).
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { decrementIngredientIdleCount, incrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import { setSlot, setSpareRounds, addMagazines, removeMagazines, EMPTY_AMMO } from './playerSlice';
import { changeInventory, itemCount } from '../../inventory';
import { INGREDIENT_DEFS } from '../../../data/items';
import { AMMO_SLOT_SIZE } from '../../../data/player';

// Items worn or held in a slot ('armour', 'weapon'), and magazines ('ammo'), from items.js.
export const itemsForSlot = (slot) => Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].slot === slot);
export const magazineSize = (item) => INGREDIENT_DEFS[item]?.magazineSize || 0;

// A gun (or turret) fires only ammo of its own category, as in Factorio (user's rule, 2027-01-02):
// the Pistol, SMG and Gun Turret fire bullets, the Shotgun fires shotgun shells.
export const firesAmmo = (gun, ammo) => Boolean(gun && ammo) && INGREDIENT_DEFS[gun]?.ammoCategory === INGREDIENT_DEFS[ammo]?.ammoCategory;
export const ammoFor = (gun) => itemsForSlot('ammo').filter(ammo => firesAmmo(gun, ammo));
// "Firearm Magazines", "Shotgun Shells": for alerts
const plural = (name) => (name.endsWith('s') ? name : `${name}s`);
export const ammoNames = (gun) => ammoFor(gun).map(plural).join(' or ');

// Magazines that can come out: whole ones only. A part-fired magazine stays in the slot.
export const unloadable = (ammo) =>
    (ammo.count > 0 && ammo.rounds < magazineSize(ammo.item) ? ammo.count - 1 : ammo.count);

export const equip = (item) => (dispatch, getState) => {
    const state = getState();
    const def = INGREDIENT_DEFS[item];
    if (!def?.isEquipment) return;
    const worn = state.player[def.slot];
    if (worn === item) {
        dispatch(addAlert(`${item} is already equipped.`));
        return;
    }
    if (worn) {   // one item per slot: take the other one off first
        dispatch(addAlert(`Take off your ${worn} first.`));
        return;
    }
    if ((state.ingredients[item]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${item}`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: item, amount: 1 }));
    dispatch(setSlot({ slot: def.slot, item }));
    // Allowed, so a part-fired magazine never traps the player, but it won't fire until they match
    const loaded = state.player.ammo.item;
    if (def.slot === 'weapon' && loaded && !firesAmmo(item, loaded)) {
        dispatch(addAlert(`The ${item} fires ${ammoNames(item)}: the ${plural(loaded)} in your ammo slot won't fit it.`));
    }
};

export const unequip = (item) => (dispatch, getState) => {
    const def = INGREDIENT_DEFS[item];
    if (!def?.isEquipment || getState().player[def.slot] !== item) return;
    dispatch(setSlot({ slot: def.slot, item: null }));
    dispatch(incrementIngredientIdleCount({ itemName: item, amount: 1 }));
};

export const loadAmmo = (item) => (dispatch, getState) => {
    const state = getState();
    if (INGREDIENT_DEFS[item]?.slot !== 'ammo') return;
    const { ammo } = state.player;
    if (ammo.item && ammo.item !== item) {   // one ammo type at a time, like a single fuel slot (D21)
        dispatch(addAlert(`The ammo slot holds ${ammo.item}. Use them up or take them out first.`));
        return;
    }
    if (state.player.weapon && !firesAmmo(state.player.weapon, item)) {
        dispatch(addAlert(`The ${state.player.weapon} fires ${ammoNames(state.player.weapon)}.`));
        return;
    }
    if (itemCount(state, item) < 1) {
        dispatch(addAlert(`Not enough ${item}`));
        return;
    }
    if (ammo.count >= AMMO_SLOT_SIZE) {
        dispatch(addAlert(`Cannot add more ${item}, limit reached.`));
        return;
    }
    changeInventory(dispatch, item, -1);
    dispatch(addMagazines({ item, amount: 1, magazineSize: magazineSize(item) }));
};

// Refunds are never capped by storage (D15).
export const unloadAmmo = (item) => (dispatch, getState) => {
    const { ammo } = getState().player;
    if (ammo.item !== item || unloadable(ammo) < 1) return;
    dispatch(removeMagazines(1));
    changeInventory(dispatch, item, 1);
};

// ---------------------------------------------------------------------
// The gun cycle (D56): the Shoot row's < > buttons equip the next (or previous) gun owned and
// swap the ammo slot to match, so the kit stays one gun and one ammo slot:
//   - whole magazines the new gun can't fire go back to the inventory;
//   - a part-fired one is kept aside in the kit (spareRounds) and comes back when its gun does;
//   - the new gun's ammo goes in: its spare first, then up to as many magazines as were in the
//     slot, from the inventory where it has them.
// Not during a raid (the gun is busy). Shoot Trees, Fight Back and raids all use the new gun.
// ---------------------------------------------------------------------
export const ownedGuns = (state) => itemsForSlot('weapon').filter(gun => (state.ingredients[gun]?.count || 0) >= 1);

// Put the slot's ammo away: whole magazines to the inventory, a part-fired one aside
const putAmmoAway = (dispatch, state) => {
    const { ammo } = state.player;
    if (ammo.count < 1) return;
    const size = magazineSize(ammo.item);
    const part = ammo.rounds < size ? ammo.rounds : 0;
    const whole = part ? ammo.count - 1 : ammo.count;
    // merged with one already aside: any whole magazine that makes goes back too
    const kept = (state.player.spareRounds?.[ammo.item] || 0) + part;
    const spare = kept % size;
    changeInventory(dispatch, ammo.item, whole + Math.floor(kept / size));
    dispatch(setSpareRounds({ item: ammo.item, rounds: spare }));
    dispatch(setSlot({ slot: 'ammo', item: EMPTY_AMMO }));
};

// Load `magazines` of the gun's ammo: the first type it fires that the player has
const loadAmmoFor = (dispatch, state, gun, magazines) => {
    const spareOf = (item) => state.player.spareRounds?.[item] || 0;
    const item = ammoFor(gun).find(a => spareOf(a) > 0 || itemCount(state, a) > 0);
    if (!item) return;
    const spare = spareOf(item);
    const fromInventory = Math.max(0, Math.min(itemCount(state, item), magazines - (spare ? 1 : 0), AMMO_SLOT_SIZE - (spare ? 1 : 0)));
    const count = fromInventory + (spare ? 1 : 0);
    if (count < 1) return;
    changeInventory(dispatch, item, -fromInventory);
    dispatch(setSpareRounds({ item, rounds: 0 }));
    dispatch(setSlot({ slot: 'ammo', item: { item, count, rounds: spare || magazineSize(item) } }));
};

export const cycleWeapon = (step = 1) => (dispatch, getState) => {
    const state = getState();
    if (state.raid?.active) {
        dispatch(addAlert('Your gun is busy with the raid.'));
        return;
    }
    const guns = ownedGuns(state);
    const current = state.player.weapon;
    const i = guns.indexOf(current);
    const next = guns[((i < 0 ? (step > 0 ? -1 : 0) : i) + step + guns.length) % guns.length];
    if (!next || next === current) return;
    const { ammo } = state.player;
    if (!firesAmmo(next, ammo.item)) {   // an empty slot still gets the new gun's spare back
        putAmmoAway(dispatch, state);
        loadAmmoFor(dispatch, getState(), next, ammo.count);
    }
    if (current) dispatch(unequip(current));
    dispatch(equip(next));
};
