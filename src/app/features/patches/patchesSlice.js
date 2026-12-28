import { createSlice } from '@reduxjs/toolkit';

// Resource PATCHES: the local "banks" where mined items wait before being banked into the inventory.
// (This slice was called `sites` / `siteCounts`. It was renamed in Phase 2 so that "sites" can mean the
// new Sectors/Sites grid. See docs/LEGACY_CODE.md.)
const initialState = {
    banks: {},                   // items mined and waiting at each patch, e.g. { Wood: 3 }
    pendingMachineOutput: {},    // reserved for machine output (drills, Phase 7) so storage can't be overfilled
    mining: {}                   // manual mining in progress, advanced by the tick: { Stone: { ticksDone: 3, ticksNeeded: 20 } }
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
            state.mining = {};
        },
        // Manual mining (Phase 3): progress lives in state, so it can be shown, saved and tested
        startMiningAction: (state, action) => {
            const { itemName, ticksNeeded } = action.payload;
            state.mining[itemName] = { ticksDone: 0, ticksNeeded };
        },
        advanceMining: (state, action) => {
            // one tick of progress for every mine in progress (less while recovering, stage 11.9c)
            for (const job of Object.values(state.mining)) {
                job.ticksDone += action.payload ?? 1;
            }
        },
        finishMiningAction: (state, action) => {
            delete state.mining[action.payload];
        }
    }
});

export const {
    setBankCount,
    incrementBankCount,
    setPendingOutput,
    incrementPendingOutput,
    clearPatchData,
    startMiningAction,
    advanceMining,
    finishMiningAction
} = patchesSlice.actions;

export default patchesSlice.reducer;
