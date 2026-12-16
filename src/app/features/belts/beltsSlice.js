import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// BELT PROGRESS (stage 8.8). NOT saved.
//
//   progress['patch:Stone'] = 0.4   // part of the next item already carried
//
// How many Belt Lanes sit where is saved in `attachments`. This slice only holds the
// fraction of an item carried so far, so a slow belt (1.875/s = 0.094 items a tick)
// still delivers at its exact average rate. Losing it on reload costs under one item.
// =====================================================================

const beltsSlice = createSlice({
    name: 'belts',
    initialState: { progress: {} },
    reducers: {
        setBeltProgress: (state, { payload: { loc, progress } }) => {
            if (progress > 0) state.progress[loc] = progress;
            else delete state.progress[loc];
        },
    },
});

export const { setBeltProgress } = beltsSlice.actions;
export default beltsSlice.reducer;
