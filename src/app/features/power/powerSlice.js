import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// POWER NETWORK (Phase 8 stage 8.6, D26). NOT saved: the balance is
// recomputed every tick (tick step 3) from the sites, pumps and consumers,
// so a save can never hold a stale power state.
//
//   demand, capacity, output   kW
//   satisfaction               0-1 (consumers run at this speed, Q8.2: from 8.7)
//   waterDraw, steamUsed       units per second
//   sites[id]                  { capacity, output } per Power site, kW;
//                              { steam, steamUsed } its steam made possible / used, units per second
//   testLoad                   kW of pretend demand, set from the Power screen in
//                              test/speed mode only, until real consumers arrive (8.7)
// =====================================================================

export const emptyBalance = {
    demand: 0, capacity: 0, output: 0, satisfaction: 1, waterDraw: 0, steamUsed: 0, sites: {},
};

const powerSlice = createSlice({
    name: 'power',
    initialState: { ...emptyBalance, testLoad: 0 },
    reducers: {
        setBalance: (state, { payload }) => ({ ...payload, testLoad: state.testLoad }),
        changeTestLoad: (state, { payload: amount }) => {
            state.testLoad = Math.max(0, state.testLoad + amount);
        },
    },
});

export const { setBalance, changeTestLoad } = powerSlice.actions;
export default powerSlice.reducer;
