import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// DEFENCES (D53). Saved. What each site or patch has in its Defences section:
//   byLoc: { [loc]: { walls, turrets, ammo: { item, count, rounds } } }
//     walls     Stone Walls placed: one count; the layers are worked out from it (walls.js)
//     turrets   Gun Turrets placed
//     ammo      the turrets' shared magazine slot (step 3)
// A place with nothing placed has no entry.
// =====================================================================

export const EMPTY_DEFENCES = { walls: 0, turrets: 0, ammo: { item: null, count: 0, rounds: 0 } };

// Which field each defence item is counted in
export const DEFENCE_FIELD = { 'Stone Wall': 'walls', 'Gun Turret': 'turrets' };

const defencesSlice = createSlice({
    name: 'defences',
    initialState: { byLoc: {} },
    reducers: {
        // { loc, type: 'Stone Wall' | 'Gun Turret', amount: +1 / -1 }
        changeDefence: (state, { payload: { loc, type, amount } }) => {
            const field = DEFENCE_FIELD[type];
            if (!field) return;
            const d = state.byLoc[loc] || (state.byLoc[loc] = JSON.parse(JSON.stringify(EMPTY_DEFENCES)));
            d[field] = Math.max(0, d[field] + amount);
            if (d.walls === 0 && d.turrets === 0 && d.ammo.count === 0 && d.ammo.rounds === 0) delete state.byLoc[loc];
        },
    },
});

export const defencesAt = (state, loc) => state.defences?.byLoc[loc] || EMPTY_DEFENCES;
export const placedDefence = (state, loc, type) => defencesAt(state, loc)[DEFENCE_FIELD[type]] || 0;

export const { changeDefence } = defencesSlice.actions;
export default defencesSlice.reducer;
