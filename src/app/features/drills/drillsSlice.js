import { createSlice } from '@reduxjs/toolkit';
import { tidy } from '../machines/common';

// =====================================================================
// DRILLS ON ORE PATCHES (Phase 7a). Saved.
//
//   state[ore][drillType] = {
//     machines: 3,              // drills of this type placed on the patch
//     fuel: { Coal: 2.5 },      // loaded fuel (burner drills), up to 10 per drill
//     cycle: null | { work, selfFeed },
//   }
// A cycle's fuel is taken when it starts, so removing a drill mid-cycle loses it (D18).
// selfFeed: a Burner Drill on Coal with no fuel mines a Coal into its own fuel instead
// of the bank (copied from the old MachineOnSite payout).
// =====================================================================

const group = (state, ore, type) => {
    state[ore] ??= {};
    state[ore][type] ??= { machines: 0, fuel: {}, cycle: null };
    return state[ore][type];
};

const drillsSlice = createSlice({
    name: 'drills',
    initialState: {},
    reducers: {
        placeDrill: (state, { payload: { ore, type } }) => {
            group(state, ore, type).machines += 1;
        },
        // Removing any drill loses the cycle in progress (D18).
        takeDrill: (state, { payload: { ore, type } }) => {
            const g = group(state, ore, type);
            g.machines -= 1;
            g.cycle = null;
        },
        changeDrillFuel: (state, { payload: { ore, type, fuelName, amount } }) => {
            const g = group(state, ore, type);
            g.fuel[fuelName] = Math.max(0, tidy((g.fuel[fuelName] || 0) + amount));
        },
        startDrillCycle: (state, { payload: { ore, type, selfFeed = false } }) => {
            group(state, ore, type).cycle = { work: 0, selfFeed };
        },
        // speed: 1, or the power satisfaction for electric drills (Q8.2, stage 8.7)
        advanceDrillCycle: (state, { payload: { ore, type, speed = 1 } }) => {
            const g = group(state, ore, type);
            if (g.cycle) g.cycle.work += g.machines * speed;
        },
        endDrillCycle: (state, { payload: { ore, type } }) => {
            group(state, ore, type).cycle = null;
        },
    },
});

export const {
    placeDrill, takeDrill, changeDrillFuel, startDrillCycle, advanceDrillCycle, endDrillCycle,
} = drillsSlice.actions;
export default drillsSlice.reducer;
