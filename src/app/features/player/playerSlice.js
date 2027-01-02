import { createSlice } from '@reduxjs/toolkit';
import { PLAYER_MAX_HEALTH } from '../../../data/player';

// =====================================================================
// THE PLAYER (stage 11.5+, D47). Saved.
//
//   health        out of PLAYER_MAX_HEALTH; biters lower it in raids (stage 11.9b)
//   armour         the item worn in the armour slot, or null
//   weapon        the item in the weapon slot, or null
//   ammo          the ammo slot: { item, count, rounds }
//                   item    the magazine type in it (one type at a time), or null when empty
//                   count   magazines in the slot, the one being fired included
//                   rounds  rounds left in the magazine being fired (0 when the slot is empty)
//   spareRounds   part-fired magazines kept aside when the gun cycle swaps the ammo (D56):
//                 { 'Firearm Magazine': 6 } is one magazine with 6 rounds left. Part of the kit.
//   shotCooldown  ticks until the weapon can fire again (stage 11.5+ step D). It can be a fraction,
//                 and end just below 0: that leftover counts towards the next shot, so a
//                 researched 4.4 shots a second (4.55 ticks) really fires 4.4 a second.
//
// Equipped armour and weapons come out of the item's idle pool, like a placed machine:
// you still own them (count), they just aren't idle. Magazines in the ammo slot leave
// the inventory, like fuel loaded into a furnace.
// =====================================================================

export const EMPTY_AMMO = { item: null, count: 0, rounds: 0 };

const playerSlice = createSlice({
    name: 'player',
    // repairHealth: health left in the Repair Pack being used (stage 11.7, like the ammo's rounds)
    // lastHitTick: the game tick of the last hit (regeneration waits after it); recoveringTicks: the
    // death penalty's countdown, hands at a quarter speed while > 0 (stage 11.9c, D51)
    initialState: { health: PLAYER_MAX_HEALTH, armour: null, weapon: null, ammo: EMPTY_AMMO, spareRounds: {}, shotCooldown: 0, repairHealth: 0, lastHitTick: null, recoveringTicks: 0 },
    reducers: {
        setSlot: (state, { payload: { slot, item } }) => {
            state[slot] = item;
        },
        // Magazines into the slot. Into an empty slot, the first one starts full.
        addMagazines: (state, { payload: { item, amount, magazineSize } }) => {
            if (state.ammo.count === 0) state.ammo = { item, count: 0, rounds: magazineSize };
            state.ammo.count += amount;
        },
        // One shot (stage 11.5+ step D). The last round of a magazine uses it up: the count
        // drops by 1 and the next magazine starts full. The last magazine empties the slot.
        spendRound: (state, { payload: { magazineSize } }) => {
            if (state.ammo.count < 1) return;
            state.ammo.rounds -= 1;
            if (state.ammo.rounds > 0) return;
            state.ammo.count -= 1;
            state.ammo = state.ammo.count > 0 ? { ...state.ammo, rounds: magazineSize } : EMPTY_AMMO;
        },
        // The weapon's cooldown after a shot: set by the shot, counted down in tick step 1.
        setHealth: (state, { payload }) => {
            state.health = Math.max(0, Math.min(PLAYER_MAX_HEALTH, payload));
        },
        markHit: (state, { payload: tick }) => {
            state.lastHitTick = tick;
        },
        setRecovering: (state, { payload: ticks }) => {
            state.recoveringTicks = ticks;
        },
        setRepairHealth: (state, { payload }) => {
            state.repairHealth = payload;
        },
        startShotCooldown: (state, { payload: ticks }) => {
            state.shotCooldown = ticks + Math.min(0, state.shotCooldown);
        },
        tickShotCooldown: (state) => {
            if (state.shotCooldown > 0) state.shotCooldown -= 1;
        },
        // D56: a part-fired magazine put aside (rounds) or taken back (rounds 0 or null)
        setSpareRounds: (state, { payload: { item, rounds } }) => {
            state.spareRounds = state.spareRounds || {};
            if (rounds > 0) state.spareRounds[item] = rounds;
            else delete state.spareRounds[item];
        },
        clearSpareRounds: (state) => {
            state.spareRounds = {};
        },
        // Whole magazines out of the slot; an empty slot forgets its type.
        removeMagazines: (state, { payload: amount }) => {
            state.ammo.count = Math.max(0, state.ammo.count - amount);
            if (state.ammo.count === 0) state.ammo = EMPTY_AMMO;
        },
    },
});

export const { setSlot, setSpareRounds, clearSpareRounds, addMagazines, removeMagazines, spendRound, startShotCooldown, tickShotCooldown, setRepairHealth, setHealth, markHit, setRecovering } = playerSlice.actions;
export default playerSlice.reducer;
