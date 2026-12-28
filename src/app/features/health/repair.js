// =====================================================================
// REPAIRS (stage 11.7, user's design)
//
// A Repair button on each damage note heals the MOST damaged unit of that type there by
// repairPerClick (50), taken from the Repair Pack in use (repairHealth 600 per pack, Factorio's
// 300 durability x 2). Like the ammo's rounds, a part-used pack is kept (player.repairHealth):
// whatever the unit didn't need stays on it. When the pack runs out mid-click and another is in
// the inventory, the next one is opened so the click still heals the full 50.
//
// Repair Packs never heal the player (user's rule). Later, not built now:
//   - Fish (farmed by hand on water patches) heal the player, shown once the player first
//     loses health;
//   - bots automate repairs, after their research and a logistic network.
// =====================================================================

import { setDamaged } from './healthSlice';
import { setRepairHealth } from '../player/playerSlice';
import { addAlert } from '../notifications/notificationsSlice';
import { damagedAt, maxHealthOf, placedUnits, unitKey } from './health';
import { itemCount, changeInventory } from '../../inventory';
import { INGREDIENT_DEFS } from '../../../data/items';

export const REPAIR_PACK = 'Repair Pack';
const PACK = INGREDIENT_DEFS[REPAIR_PACK];

// Health the player can still give: the pack in use plus every pack in the inventory.
export const repairHealthLeft = (state) =>
    (state.player.repairHealth || 0) + itemCount(state, REPAIR_PACK) * PACK.repairHealth;

export const repairBlocker = (state) =>
    (repairHealthLeft(state) > 0 ? null : 'No Repair Packs. Craft some to repair machines.');

export const repairUnit = (loc, type) => (dispatch, getState) => {
    const state = getState();
    const placed = placedUnits(state)[unitKey(loc, type)] || 0;
    const hps = damagedAt(state, loc, type, placed);
    if (hps.length === 0) return;
    const blocker = repairBlocker(state);
    if (blocker) {
        dispatch(addAlert(blocker));
        return;
    }
    const max = maxHealthOf(type);
    let need = Math.min(PACK.repairPerClick, max - hps[0]);   // the most damaged unit (the list is lowest first)
    let inPack = state.player.repairHealth || 0;
    let packs = itemCount(state, REPAIR_PACK);
    let healed = 0;
    while (need > 0 && (inPack > 0 || packs > 0)) {
        if (inPack <= 0) {                                   // open the next pack
            changeInventory(dispatch, REPAIR_PACK, -1);
            packs -= 1;
            inPack = PACK.repairHealth;
        }
        const use = Math.min(need, inPack);
        inPack -= use;
        need -= use;
        healed += use;
    }
    dispatch(setRepairHealth(inPack));
    const hp = hps[0] + healed;
    const list = [...(state.health.damaged[unitKey(loc, type)] || [])];
    list.splice(list.indexOf(hps[0]), 1);
    if (hp < max) list.push(hp);
    dispatch(setDamaged({ key: unitKey(loc, type), hps: list }));
};
