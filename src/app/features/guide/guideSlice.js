import { createSlice } from '@reduxjs/toolkit';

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
    },
    reducers: {
        hideGuide: (state) => { state.hidden = true; },
        dismissSpotlight: (state) => { state.spotlightSeen = true; },
    },
});

export const { hideGuide, dismissSpotlight } = guideSlice.actions;
export default guideSlice.reducer;
