import { createSlice } from '@reduxjs/toolkit';
import { tidy } from '../machines/common';

// =====================================================================
// INSERTERS (Phase 7b, D5, D19). Saved.
// Inserters attach to a LOCATION, not to a machine:
//   'site:1'       a Sectors site (feeds its furnaces' input and fuel)
//   'patch:Stone'  an ore patch (feeds its burner drills' fuel)
//
//   state[location][inserterType] = {
//     count: 2,                 // inserters of this type attached
//     fuel: { Wood: 0.965 },    // the Burner Inserters' own fuel
//     swing: null | { work, target, item, amount },
//   }
// target: 'input' | 'fuel' (into the location) or 'self' (a Burner Inserter refuelling itself).
// The swing's item is already out of the inventory: it is in the inserter's hand.
// =====================================================================

const group = (state, loc, type) => {
    state[loc] ??= {};
    state[loc][type] ??= { count: 0, fuel: {}, swing: null };
    return state[loc][type];
};

const insertersSlice = createSlice({
    name: 'inserters',
    initialState: {},
    reducers: {
        placeInserter: (state, { payload: { loc, type } }) => {
            group(state, loc, type).count += 1;
        },
        takeInserter: (state, { payload: { loc, type } }) => {
            const g = group(state, loc, type);
            g.count -= 1;
            g.swing = null;
        },
        changeInserterFuel: (state, { payload: { loc, type, fuelName, amount } }) => {
            const g = group(state, loc, type);
            g.fuel[fuelName] = Math.max(0, tidy((g.fuel[fuelName] || 0) + amount));
        },
        startSwing: (state, { payload: { loc, type, target, item, amount } }) => {
            group(state, loc, type).swing = { work: 0, target, item, amount };
        },
        // speed: 1, or the power satisfaction for electric inserters (Q8.2, stage 8.7)
        advanceSwing: (state, { payload: { loc, type, speed = 1 } }) => {
            const g = group(state, loc, type);
            if (g.swing) g.swing.work += g.count * speed;
        },
        endSwing: (state, { payload: { loc, type } }) => {
            group(state, loc, type).swing = null;
        },
    },
});

export const {
    placeInserter, takeInserter, changeInserterFuel, startSwing, advanceSwing, endSwing,
} = insertersSlice.actions;
export default insertersSlice.reducer;
