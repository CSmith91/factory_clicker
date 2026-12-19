import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// MODIFIERS (Phase 5, note N5.1)
//
// Upgrades from research are stored here as multipliers on top of the
// fixed base values in src/data, never as edits to src/data itself.
// The effective value is worked out by a selector (e.g. selectMineTime).
//
//   mineTime: { Wood: 0.5 }  means Wood takes 0.5 × its base hand-mining time.
//   toolWear: { Hammer: 0.2 } means the Hammer loses 0.2 × its base corrodeRate per use
//                            (Steel Tools: it lasts 5× as long). Missing in older saves: read it as `toolWear?.`
// Multipliers stack: two ×0.5 upgrades give ×0.25.
// This slice is saved.
// =====================================================================

const initialState = {
  mineTime: {},
  toolWear: {},
};

const modifiersSlice = createSlice({
  name: 'modifiers',
  initialState,
  reducers: {
    // payload: { Wood: 0.5, Stone: 0.5 }
    multiplyMineTime: (state, action) => {
      for (const [ore, factor] of Object.entries(action.payload)) {
        state.mineTime[ore] = (state.mineTime[ore] ?? 1) * factor;
      }
    },
    // payload: { Hammer: 0.2 }
    multiplyToolWear: (state, action) => {
      state.toolWear = state.toolWear || {};
      for (const [tool, factor] of Object.entries(action.payload)) {
        state.toolWear[tool] = (state.toolWear[tool] ?? 1) * factor;
      }
    },
  },
});

export const { multiplyMineTime, multiplyToolWear } = modifiersSlice.actions;
export default modifiersSlice.reducer;
