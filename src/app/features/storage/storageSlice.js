import { createSlice } from '@reduxjs/toolkit';
import { cheat } from '../../../config';

const initialState = {
  Ores: 30 + cheat,
  Ingredients: 50 + cheat,
  Machines: 20 + cheat,
  Lanes: 1,   // multiplier on every lane item's `max` (lane-cap research, stage 8.9)
  Error: 69,
};

const storageSlice = createSlice({
  name: 'storage',
  initialState,
  reducers: {
    setStorageValue: (state, action) => {
      const { key, value } = action.payload;
      state[key] = value;
    },
    bulkSetStorage: (state, action) => {
      return { ...state, ...action.payload };
    },
    // Raise caps, e.g. research "Wooden Crates": { Ores: 20, Ingredients: 50 }
    addStorage: (state, action) => {
      for (const [key, amount] of Object.entries(action.payload)) {
        state[key] = (state[key] || 0) + amount;
      }
    },
    // Multiply caps, e.g. research "More Lanes": { Lanes: 2 }
    multiplyStorage: (state, action) => {
      for (const [key, factor] of Object.entries(action.payload)) {
        state[key] = (state[key] ?? 1) * factor;
      }
    },
  },
});

export const { setStorageValue, bulkSetStorage, addStorage, multiplyStorage } = storageSlice.actions;
export default storageSlice.reducer;