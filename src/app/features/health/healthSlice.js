import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// HEALTH (stage 11.6a, D48). Saved.
//
//   damaged[key] = [hp, hp, ...]   the health of each DAMAGED unit of one type at one location,
//                                  lowest first. key = unitKey(loc, type), e.g. 'site:1|Stone Furnace'.
//
// Only damaged units are listed: every other placed unit is at full health (maxHealth in
// items.js). So a big healthy base saves nothing here, and healthy units are interchangeable.
// =====================================================================

const sortUp = (list) => [...list].sort((a, b) => a - b);

const healthSlice = createSlice({
    name: 'health',
    initialState: { damaged: {} },
    reducers: {
        // Replace one key's list (an empty list removes the key).
        setDamaged: (state, { payload: { key, hps } }) => {
            if (hps.length === 0) delete state.damaged[key];
            else state.damaged[key] = sortUp(hps);
        },
    },
});

export const { setDamaged } = healthSlice.actions;
export default healthSlice.reducer;
