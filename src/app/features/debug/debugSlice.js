import { createSlice } from '@reduxjs/toolkit';

// Developer controls. This slice is NOT saved (see app/persistence.js), so a reload
// always starts unpaused at normal speed. `paused` is also the player's Pause button
// (Components/PauseControl.jsx, 2026-12-19): one flag, so the two can never disagree.
const initialState = {
  debug: false,   // show extra numbers in the UI
  paused: false,  // game loop paused (the Step button still advances one tick)
  speed: 1        // game speed multiplier: 1, 10 or 100 (engine/constants.js DEBUG_SPEEDS)
};

const debugSlice = createSlice({
  name: 'debug',
  initialState,
  reducers: {
    toggleDebug: (state) => {
      state.debug = !state.debug;
    },
    setDebug: (state, action) => {
      state.debug = action.payload;
    },
    togglePause: (state) => {
      state.paused = !state.paused;
    },
    setSpeed: (state, action) => {
      state.speed = action.payload;
    }
  }
});

export const { toggleDebug, setDebug, togglePause, setSpeed } = debugSlice.actions;
export default debugSlice.reducer;
