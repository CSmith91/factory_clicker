import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// PUMPS ON FLUID PATCHES (Phase 8 stage 8.3). Saved.
//
//   state[fluid][pumpType] = 2      // pumps of this type placed on the patch
//
// Pumps have no fuel, no cycle and no cap (Q8.10, 2026-12-15): a placed pump
// simply adds its fluidOut rate to the patch's supply.
// =====================================================================

const pumpsSlice = createSlice({
    name: 'pumps',
    initialState: {},
    reducers: {
        placePump: (state, { payload: { fluid, type } }) => {
            state[fluid] ??= {};
            state[fluid][type] = (state[fluid][type] || 0) + 1;
        },
        takePump: (state, { payload: { fluid, type } }) => {
            if ((state[fluid]?.[type] || 0) > 0) state[fluid][type] -= 1;
        },
    },
});

export const { placePump, takePump } = pumpsSlice.actions;
export default pumpsSlice.reducer;
