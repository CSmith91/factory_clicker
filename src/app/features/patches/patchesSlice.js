import { createSlice } from '@reduxjs/toolkit';

// Resource PATCHES: the local "banks" where mined items wait before being banked into the inventory.
// (This slice was called `sites` / `siteCounts`. It was renamed in Phase 2 so that "sites" can mean the
// new Sectors/Sites grid. See docs/LEGACY_CODE.md.)
const initialState = {
    banks: {},                   // items mined and waiting at each patch, e.g. { Wood: 3 }
    pendingMachineOutput: {}     // items currently being mined, so storage can't be overfilled
};

const patchesSlice = createSlice({
    name: 'patches',
    initialState,
    reducers: {
        setBankCount: (state, action) => {
            const { itemName, value } = action.payload;
            state.banks[itemName] = value;
        },
        incrementBankCount: (state, action) => {
            const { itemName, amount } = action.payload;
            if (!state.banks[itemName]) {
                state.banks[itemName] = 0;
            }
            state.banks[itemName] += amount;
        },
        setPendingOutput: (state, action) => {
            const { itemName, value } = action.payload;
            state.pendingMachineOutput[itemName] = value;
        },
        incrementPendingOutput: (state, action) => {
            const { itemName, amount } = action.payload;
            if (!state.pendingMachineOutput[itemName]) {
                state.pendingMachineOutput[itemName] = 0;
            }
            state.pendingMachineOutput[itemName] += amount;
        },
        clearPatchData: (state) => {
            state.banks = {};
            state.pendingMachineOutput = {};
        }
    }
});

export const {
    setBankCount,
    incrementBankCount,
    setPendingOutput,
    incrementPendingOutput,
    clearPatchData
} = patchesSlice.actions;

export default patchesSlice.reducer;
