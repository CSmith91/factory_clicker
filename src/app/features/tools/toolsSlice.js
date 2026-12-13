import { createSlice } from '@reduxjs/toolkit';
import { TOOL_DEFS } from '../../../data/tools';

// Only what changes during play. Definitions (corrodeRate, repair cost) are in src/data/tools.js
const initialState = {
  Axe:     { durability: 100, unlocked: true },
  Pickaxe: { durability: 100, unlocked: true },
  Hammer:  { durability: 100, unlocked: false }, // unlocked by the hammer1 research
};

const toolsSlice = createSlice({
  name: 'tools',
  initialState,
  reducers: {
    decrementDurability: (state, action) => {
      const { toolName, amount } = action.payload;
      if (state[toolName]) {
        state[toolName].durability = Math.max(
          0,
          state[toolName].durability - amount * TOOL_DEFS[toolName].corrodeRate
        );
      }
    },
    resetDurability: (state, action) => {
      const { toolName, value = 100 } = action.payload;
      if (state[toolName]) {
        state[toolName].durability = value;
      }
    },
    unlockTool: (state, action) => {
      const { toolName } = action.payload;
      if (state[toolName]) {
        state[toolName].unlocked = true;
      }
    },
  },
});

export const {
  decrementDurability,
  resetDurability,
  unlockTool,
} = toolsSlice.actions;

export default toolsSlice.reducer;
