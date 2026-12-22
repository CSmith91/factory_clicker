import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// POLLUTION (Phase 11, D40/D41). Saved.
//
//   pool   pollution not yet absorbed. Trees absorb from it (stage 11.2) and
//          attacks will spend it (stage 11.4).
//   made      all pollution ever made, for the Pollution screen (and evolution, 11.3)
//   absorbed  all pollution the trees ever absorbed (stage 11.2)
//
// The rate per minute is not stored: pollutionSources() works it out from what
// the machines are doing, so the screen and the tick always agree.
// =====================================================================

const pollutionSlice = createSlice({
    name: 'pollution',
    initialState: { pool: 0, made: 0, absorbed: 0 },
    reducers: {
        addPollution: (state, { payload: amount }) => {
            state.pool += amount;
            state.made += amount;
        },
        // Trees take from the pool (stage 11.2); never more than is there.
        absorbPollution: (state, { payload: amount }) => {
            const taken = Math.min(state.pool, amount);
            state.pool -= taken;
            state.absorbed += taken;
        },
    },
});

export const { addPollution, absorbPollution } = pollutionSlice.actions;
export default pollutionSlice.reducer;
