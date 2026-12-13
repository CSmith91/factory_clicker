import { createSlice } from '@reduxjs/toolkit';
import { BUS_LANES } from '../../../data/bus';
import { testMode } from '../../../config';

// =====================================================================
// THE BELT BUS (Phase 7c, D5, D19). Saved.
// A lane:
//   no:        1-8 (costs and gains in src/data/bus.js)
//   unlocked:  can be cleared (lanes 1-2 at the start; 3-8 wait for OQ4)
//   clear:     paid for, so a belt can be placed
//   belt:      null or the Belt Lane item on it, e.g. 'Belt Lane'
//   origin:    null, 'patch:<ore>' or 'site:<id>': the bank it takes from
//   trip:      null or { item, progress }: the item on the belt (already out of its bank),
//              progress 0 → 1 at beltSpeed items per second
//   carry:     progress left over from the last delivery, so the average rate is exact
// =====================================================================

const initialState = {
    lanes: BUS_LANES.map(l => ({
        no: l.no,
        unlocked: l.startsUnlocked || testMode,
        clear: testMode,          // as the old game: testMode starts with lanes cleared
        belt: null,
        origin: null,
        trip: null,
        carry: 0,
    })),
};

const lane = (state, no) => state.lanes.find(l => l.no === no);

const busSlice = createSlice({
    name: 'bus',
    initialState,
    reducers: {
        markLaneClear: (state, { payload: no }) => { lane(state, no).clear = true; },
        unlockLane: (state, { payload: no }) => { lane(state, no).unlocked = true; },
        setLaneBelt: (state, { payload: { no, belt } }) => { lane(state, no).belt = belt; },
        setLaneOrigin: (state, { payload: { no, origin } }) => { lane(state, no).origin = origin; },
        startTrip: (state, { payload: { no, item } }) => {
            const l = lane(state, no);
            l.trip = { item, progress: l.carry };
            l.carry = 0;
        },
        advanceTrip: (state, { payload: { no, step } }) => {
            const l = lane(state, no);
            if (l.trip) l.trip.progress += step;
        },
        // Delivered: keep the leftover progress for the next item (if one is waiting next tick).
        endTrip: (state, { payload: { no, keepCarry } }) => {
            const l = lane(state, no);
            l.carry = keepCarry && l.trip ? Math.max(0, l.trip.progress - 1) : 0;
            l.trip = null;
        },
        resetCarry: (state, { payload: no }) => { lane(state, no).carry = 0; },
    },
});

export const {
    markLaneClear, unlockLane, setLaneBelt, setLaneOrigin, startTrip, advanceTrip, endTrip, resetCarry,
} = busSlice.actions;
export default busSlice.reducer;
