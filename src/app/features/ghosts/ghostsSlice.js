import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// GHOSTS (stage 11.6c, D48). Saved.
//
// What swarms destroyed and the player has not yet placed back, per site or patch:
//   byLoc['site:1'] = { lost: { 'Stone Furnace': 2 }, expiresAt: <game tick> }
//
// Each new loss at a location restarts its badge: expiresAt = now + GHOST_BADGE_SECONDS
// (game time, user's answers). Placing the same type at the same location counts it down;
// the badge goes when nothing is left or the time runs out. Forever once bots exist (later).
// The simulation never reads this: it is only a record for the player.
// =====================================================================

const ghostsSlice = createSlice({
    name: 'ghosts',
    initialState: { byLoc: {} },
    reducers: {
        recordLoss: (state, { payload: { loc, type, expiresAt } }) => {
            const ghost = state.byLoc[loc] || (state.byLoc[loc] = { lost: {}, expiresAt });
            ghost.lost[type] = (ghost.lost[type] || 0) + 1;
            ghost.expiresAt = expiresAt;
        },
        placeBack: (state, { payload: { loc, type } }) => {
            const ghost = state.byLoc[loc];
            if (!ghost?.lost[type]) return;
            ghost.lost[type] -= 1;
            if (ghost.lost[type] === 0) delete ghost.lost[type];
            if (Object.keys(ghost.lost).length === 0) delete state.byLoc[loc];
        },
        expireGhosts: (state, { payload: tick }) => {
            for (const [loc, ghost] of Object.entries(state.byLoc)) {
                if (ghost.expiresAt <= tick) delete state.byLoc[loc];
            }
        },
    },
});

export const { recordLoss, placeBack, expireGhosts } = ghostsSlice.actions;

// The ghost at one location, or null
export const ghostAt = (state, loc) => state.ghosts?.byLoc[loc] || null;
export const ghostCount = (ghost) => Object.values(ghost?.lost || {}).reduce((sum, n) => sum + n, 0);

export default ghostsSlice.reducer;
