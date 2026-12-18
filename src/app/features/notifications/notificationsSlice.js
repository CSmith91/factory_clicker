import { createSlice } from '@reduxjs/toolkit';

// Alerts shown in the messages panel.
export const MAX_ALERTS = 5;        // a 6th alert pushes out the oldest straight away
export const ALERT_MS = 4000;       // each alert disappears 4 s after it appeared

const initialState = {
  messages: [],       // [{ id, text, createdAt }], oldest first
  nextId: 1,          // a counter, so two alerts in the same millisecond never share an id
  playAudio: false   // false, or the sound to play: 'cannot' (default) or 'unlock' (research complete)
};

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    // Called as addAlert('text'), as before. The time is stamped here, outside the reducer,
    // so the reducer itself stays pure.
    addAlert: {
      reducer: (state, action) => {
        const { sound, ...message } = action.payload;
        state.messages.push({ id: state.nextId, ...message });
        state.nextId += 1;
        if (state.messages.length > MAX_ALERTS) {
          state.messages.splice(0, state.messages.length - MAX_ALERTS);   // drop the oldest
        }
        state.playAudio = sound;
      },
      // addAlert('text') plays the 'cannot' sound; addAlert('text', 'unlock') the unlock sound.
      prepare: (text, sound = 'cannot') => ({ payload: { text, sound, createdAt: Date.now() } }),
    },
    removeAlert: (state, action) => {
      state.messages = state.messages.filter(msg => msg.id !== action.payload);
    },
    clearAlerts: (state) => {
      state.messages = [];
    },
    stopAudio: (state) => {
      state.playAudio = false;
    }
  }
});

export const { addAlert, removeAlert, clearAlerts, stopAudio } = notificationsSlice.actions;
export default notificationsSlice.reducer;
