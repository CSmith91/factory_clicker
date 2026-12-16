import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// STOCK MINIMUMS (user's request, 2026-12-16). Saved.
//
//   state['Wood'] = 10     // keep at least 10 Wood
//
// Automation (inserters feeding machines, and Burner Inserters refuelling
// themselves) only takes what is above the minimum. The player's own actions
// (repairs, hand-loading, crafting) ignore it. Set from the Stock tile in steps
// of RESERVE_STEP; 0 means no minimum, and removes the entry.
// =====================================================================

export const RESERVE_STEP = 5;   // the stepper's step (user's choice)

const reservesSlice = createSlice({
    name: 'reserves',
    initialState: {},
    reducers: {
        changeReserve: (state, { payload: { itemName, amount } }) => {
            const next = Math.max(0, (state[itemName] || 0) + amount);
            if (next > 0) state[itemName] = next;
            else delete state[itemName];
        },
    },
});

export const { changeReserve } = reservesSlice.actions;
export default reservesSlice.reducer;

// How much of an item automation may take: what you have above the minimum.
export const reserveOf = (state, itemName) => state.reserves?.[itemName] || 0;
