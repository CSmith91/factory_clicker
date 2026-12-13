import { createSlice } from '@reduxjs/toolkit';
import { testMode } from '../../../config';

export const oresSlice = createSlice({
    name: 'ores',
    // Only what changes during play. Definitions (canHandMine, craftTime, fuelValue...) are in src/data/items.js
    // patch.size is how much ore is left in the patch, so it changes as you mine.
    initialState: {
        "Wood":        { count: 0, tempCount: 0, clicked: 0, harvested: 0, unlocked: true },
        "Stone":       { count: 0, tempCount: 0, clicked: 0,               unlocked: true,     patch: { number: 1, size: 120000 } },
        "Iron Ore":    { count: 0, tempCount: 0, clicked: 0,               unlocked: true,     patch: { number: 1, size: 350000 } },
        "Coal":        { count: 0, tempCount: 0, clicked: 0,               unlocked: testMode, patch: { number: 1, size: 345000 } },
        "Copper Ore":  { count: 0, tempCount: 0, clicked: 0,               unlocked: testMode, patch: { number: 1, size: 340000 } },
        "Water":       { count: 0, tempCount: 0,                           unlocked: testMode },
        "Crude Oil":   { count: 0, tempCount: 0,                           unlocked: testMode },
        "Uranium Ore": { count: 0, tempCount: 0,                           unlocked: testMode }
    },

    reducers: {
        incrementOreCount: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            state[itemName].count += amount;
        },
        decrementOreCount: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            state[itemName].count = Math.max(0, state[itemName].count - amount);
        },
        incrementOreTempCount: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            state[itemName].tempCount += amount;
        },
        incrementOreClicked: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            state[itemName].clicked += amount;
        },
        incrementHarvested: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            if (state[itemName].hasOwnProperty('harvested')) {
                state[itemName].harvested += amount;
            }
        },
        decrementPatchSize: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            if (state[itemName].patch) {
                state[itemName].patch.size -= amount;
            }
        },
        unlock: (state, action) => {
            const { itemName } = action.payload;
            state[itemName].unlocked = true;
        }
    }
});

export const {
    incrementOreCount,
    decrementOreCount,
    incrementOreTempCount,
    incrementOreClicked,
    incrementHarvested,
    decrementPatchSize,
    unlock
} = oresSlice.actions;

export default oresSlice.reducer;