import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// DEFENCES (D53). Saved. What each site or patch has in its Defences section:
//   byLoc: { [loc]: { walls, turrets, ammo: { item, count, rounds } } }
//     walls     Stone Walls placed: one count; the layers are worked out from it (walls.js)
//     turrets   Gun Turrets placed
//     ammo      the turrets' shared magazine slot (step 3): one ammo type; `rounds` is what is
//               left in the magazine being fired, as in the player's slot (playerSlice)
// A place with nothing placed has no entry.
// =====================================================================

export const EMPTY_DEFENCES = { walls: 0, turrets: 0, ammo: { item: null, count: 0, rounds: 0 } };

// Which field each defence item is counted in
export const DEFENCE_FIELD = { 'Stone Wall': 'walls', 'Gun Turret': 'turrets' };

const entryFor = (state, loc) => state.byLoc[loc] || (state.byLoc[loc] = JSON.parse(JSON.stringify(EMPTY_DEFENCES)));
const dropIfEmpty = (state, loc) => {
    const d = state.byLoc[loc];
    if (d && d.walls === 0 && d.turrets === 0 && d.ammo.count === 0) delete state.byLoc[loc];
};

const defencesSlice = createSlice({
    name: 'defences',
    initialState: { byLoc: {} },
    reducers: {
        // { loc, type: 'Stone Wall' | 'Gun Turret', amount: +1 / -1 }
        changeDefence: (state, { payload: { loc, type, amount } }) => {
            const field = DEFENCE_FIELD[type];
            if (!field) return;
            const d = entryFor(state, loc);
            d[field] = Math.max(0, d[field] + amount);
            dropIfEmpty(state, loc);
        },
        // Whole magazines into the turret ammo slot (step 3). An empty slot starts a full magazine.
        addTurretMagazines: (state, { payload: { loc, item, amount, magazineSize } }) => {
            const d = entryFor(state, loc);
            if (d.ammo.count === 0) d.ammo = { item, count: 0, rounds: magazineSize };
            d.ammo.count += amount;
        },
        // The turrets fire `rounds` (D53 step 4): the magazine empties, then the next one opens
        spendTurretRounds: (state, { payload: { loc, rounds, magazineSize } }) => {
            const d = state.byLoc[loc];
            if (!d) return;
            let left = rounds;
            while (left > 0 && d.ammo.count > 0) {
                const take = Math.min(left, d.ammo.rounds);
                d.ammo.rounds -= take;
                left -= take;
                if (d.ammo.rounds <= 0) {
                    d.ammo.count -= 1;
                    d.ammo.rounds = d.ammo.count > 0 ? magazineSize : 0;
                }
            }
            if (d.ammo.count === 0) d.ammo = { ...EMPTY_DEFENCES.ammo };
            dropIfEmpty(state, loc);
        },
        removeTurretMagazines: (state, { payload: { loc, amount } }) => {
            const d = state.byLoc[loc];
            if (!d) return;
            d.ammo.count = Math.max(0, d.ammo.count - amount);
            if (d.ammo.count === 0) d.ammo = { ...EMPTY_DEFENCES.ammo };
            dropIfEmpty(state, loc);
        },
    },
});

export const defencesAt = (state, loc) => state.defences?.byLoc[loc] || EMPTY_DEFENCES;
export const placedDefence = (state, loc, type) => defencesAt(state, loc)[DEFENCE_FIELD[type]] || 0;

export const { changeDefence, addTurretMagazines, removeTurretMagazines, spendTurretRounds } = defencesSlice.actions;
export default defencesSlice.reducer;
