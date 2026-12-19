import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// LAB RESEARCH (Phase 9 stage 9.3, D32/D33). Saved.
//   active:    the one pack research the labs work on, or null (labs idle)
//   unitsDone: finished units per research, { automation1: 3 }. Kept when the
//              player switches, so going back carries on where it stopped.
// Whether a research is finished still lives in the research slice (unlocked).
// =====================================================================

const initialState = { active: null, unitsDone: {} };

const labResearchSlice = createSlice({
    name: 'labResearch',
    initialState,
    reducers: {
        setActiveResearch: (state, action) => {
            state.active = action.payload;
        },
        addUnit: (state, action) => {
            state.unitsDone[action.payload] = (state.unitsDone[action.payload] || 0) + 1;
        },
    },
});

export const { setActiveResearch, addUnit } = labResearchSlice.actions;
export default labResearchSlice.reducer;
