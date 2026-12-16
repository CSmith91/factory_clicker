import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// ATTACHMENTS (Phase 8, D26; ARCHITECTURE.md "Attachments"). Saved.
//
//   state['site:1'] = { 'Pipe Lane': 1 }
//
// One shape for everything bolted onto a site or patch. Stage 8.5 adds the
// first, Pipe Lanes (a Power site's water connection). Poles (8.7) and belts
// (8.8) join later; inserters may move here too.
// =====================================================================

const attachmentsSlice = createSlice({
    name: 'attachments',
    initialState: {},
    reducers: {
        attach: (state, { payload: { loc, type } }) => {
            state[loc] ??= {};
            state[loc][type] = (state[loc][type] || 0) + 1;
        },
        detach: (state, { payload: { loc, type } }) => {
            if ((state[loc]?.[type] || 0) > 0) state[loc][type] -= 1;
        },
    },
});

export const { attach, detach } = attachmentsSlice.actions;
export default attachmentsSlice.reducer;
