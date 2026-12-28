import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// THE RAID (stage 11.9b, D51). Saved, so a reload mid-raid carries on.
//
//   active: null, or { siteId, where, nestCount,
//                      nests:  [{ hp, cooldown }]   cooldown = ticks to its next biter
//                      biters: [hp, ...] }          alive, all nests' together
// One raid at a time. Tick step 5d (raid.js) runs it; the panel only shows it.
// =====================================================================

const raidSlice = createSlice({
    name: 'raid',
    initialState: { active: null },
    reducers: {
        setRaid: (state, { payload }) => {
            state.active = payload;
        },
    },
});

export const { setRaid } = raidSlice.actions;
export default raidSlice.reducer;
