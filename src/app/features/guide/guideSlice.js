import { createSlice } from '@reduxjs/toolkit';
import { removeSwarm } from '../swarms/swarmsSlice';

// =====================================================================
// THE BEGINNER'S GUIDE (D39). Saved, so it stays hidden for this game and comes
// back with a new one. Only the player's two choices live here: which step they
// are on is worked out from the game itself (guideSteps.js), never stored.
// =====================================================================
const guideSlice = createSlice({
    name: 'guide',
    initialState: {
        hidden: false,          // "Hide guide" was clicked
        spotlightSeen: false,   // the opening "clear trees" spotlight was dismissed
        combatDone: false,      // the combat lesson is over: the first swarm is gone, or it was hidden
    },
    reducers: {
        hideGuide: (state) => { state.hidden = true; },
        dismissSpotlight: (state) => { state.spotlightSeen = true; },
        finishCombatGuide: (state) => { state.combatDone = true; },
    },
    // The combat lesson (2026-12-30) ends with the first attack: once a swarm is gone,
    // beaten or with nothing left to attack, it doesn't come back.
    extraReducers: (builder) => {
        builder.addCase(removeSwarm, (state) => { state.combatDone = true; });
    },
});

export const { hideGuide, dismissSpotlight, finishCombatGuide } = guideSlice.actions;
export default guideSlice.reducer;
