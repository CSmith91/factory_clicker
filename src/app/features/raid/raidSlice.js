import { createSlice } from '@reduxjs/toolkit';
import { RAID_PRIORITY } from '../../../data/enemies';

// =====================================================================
// THE RAID (stage 11.9b, D51; rebuilt D57 step 4, save version 8). Saved, so a reload
// mid-raid carries on.
//
//   active: null, or { siteId, where, nestCount, wormCount,
//                      nests: [{ type, hp, cooldown }]   cooldown = ticks to its next unit
//                      units: [{ type, hp }]             biters and spitters, all nests' together
//                      worms: [{ type, hp }] }
//   priority: the gun's target order, e.g. ['units', 'worms', 'nests'] (RAID_PRIORITY by
//             default). The player's choice, kept between raids.
// One raid at a time. Tick step 5d (raid.js) runs it; the panel only shows it.
// =====================================================================

const raidSlice = createSlice({
    name: 'raid',
    initialState: { active: null, priority: [...RAID_PRIORITY] },
    reducers: {
        setRaid: (state, { payload }) => {
            state.active = payload;
        },
        // Move a target group one place earlier in the order (user's design, D57)
        raisePriority: (state, { payload: group }) => {
            const order = state.priority || [...RAID_PRIORITY];
            const i = order.indexOf(group);
            if (i > 0) [order[i - 1], order[i]] = [order[i], order[i - 1]];
            state.priority = order;
        },
    },
});

export const { setRaid, raisePriority } = raidSlice.actions;
export default raidSlice.reducer;
