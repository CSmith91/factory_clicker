import { createSlice } from '@reduxjs/toolkit';
import { PLAYER_MAX_HEALTH } from '../../../data/player';

// =====================================================================
// THE PLAYER (stage 11.5+, D47). Saved.
//
//   health        out of PLAYER_MAX_HEALTH; nothing lowers it yet (raids, 11.9)
//   armor         the item worn in the armour slot, or null
//   weapon        the item in the weapon slot, or null
//   ammo          the ammo slot: { item, count, rounds }
//                   item    the magazine type in it (one type at a time), or null when empty
//                   count   magazines in the slot, the one being fired included
//                   rounds  rounds left in the magazine being fired (0 when the slot is empty)
//   shotCooldown  ticks until the weapon can fire again (stage 11.5+ step D)
//
// Equipped armour and weapons come out of the item's idle pool, like a placed machine:
// you still own them (count), they just aren't idle. Magazines in the ammo slot leave
// the inventory, like fuel loaded into a furnace.
// =====================================================================

export const EMPTY_AMMO = { item: null, count: 0, rounds: 0 };

const playerSlice = createSlice({
    name: 'player',
    initialState: { health: PLAYER_MAX_HEALTH, armor: null, weapon: null, ammo: EMPTY_AMMO, shotCooldown: 0 },
    reducers: {
        setSlot: (state, { payload: { slot, item } }) => {
            state[slot] = item;
        },
        // Magazines into the slot. Into an empty slot, the first one starts full.
        addMagazines: (state, { payload: { item, amount, magazineSize } }) => {
            if (state.ammo.count === 0) state.ammo = { item, count: 0, rounds: magazineSize };
            state.ammo.count += amount;
        },
        // Whole magazines out of the slot; an empty slot forgets its type.
        removeMagazines: (state, { payload: amount }) => {
            state.ammo.count = Math.max(0, state.ammo.count - amount);
            if (state.ammo.count === 0) state.ammo = EMPTY_AMMO;
        },
    },
});

export const { setSlot, addMagazines, removeMagazines } = playerSlice.actions;
export default playerSlice.reducer;
