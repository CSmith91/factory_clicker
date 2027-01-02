import { createSlice } from '@reduxjs/toolkit';
import { STARTING_SITES } from '../../../data/sites';

// =====================================================================
// SITES (Phase 6): the Sectors grid where furnaces (and later assemblers
// and power) are placed. Only what changes during play lives here; the
// balance numbers are in src/data/sites.js. This slice is saved.
//
// A site:
//   status:        'blocked' (trees) → 'empty' (cleared, no purpose) → 'active' (has a purpose)
//   clearProgress: tree-clearing clicks made so far (kept if clearing stops, D18)
//   purpose:       'furnace', 'power' (stage 8.4), 'lab' (stage 9.2) or 'assembler' (stage 10.2)
//   machineType:   e.g. 'Stone Furnace'; one type per site (D18). A power site's is 'Boiler'.
//   machines:      how many are placed on the site (a power site: its Boilers)
//   engines:       a power site's Steam Engines, its second machine type (Q8.11: capped
//                  separately, 10 each). Missing in older saves, so read it as `engines || 0`.
//   recipeId:      the item the site makes, e.g. 'Iron Plate'; one recipe per site (D18)
//   (inserters live in insertersSlice under the key 'site:<id>', Phase 7)
//   input:         how much of the recipe's input is loaded
//   fuel:          { Wood: 3.5, Coal: 2 } loaded fuel (fractions are fuel already part-burnt)
//   inputs:        an assembler site's ingredient slots, { 'Iron Plate': 4 } (stage 10.2, D36).
//                  Each holds machines × that ingredient's amount per craft. Missing in
//                  older saves, so read it as `inputs || {}`.
//   packs:         a lab site's science packs, { 'Red Science': 4 } (stage 9.2). Missing in
//                  older saves, so read it as `packs || {}`.
//   output:        { 'Iron Plate': 4 } made and waiting in the site's bank
//   guard:         a nest site's nests and worms, rolled once when its row is found (D57 step 3,
//                  nests/guard.js): { nests: ['Biter Nest'], worms: ['Small Worm'] }. Save v7
//                  rolls one for older saves' guarded sites.
//   cycle:         null, or { work } for the smelt in progress. Its input and fuel are
//                  already taken, so removing a machine mid-cycle loses them (Q6.3).
//                  Each tick adds one unit of work per machine placed.
// =====================================================================

export const newSite = ({ id, blocked }) => ({
    id,
    status: blocked ? 'blocked' : 'empty',
    clearProgress: 0,
    purpose: null,
    machineType: null,
    machines: 0,
    engines: 0,
    recipeId: null,
    input: 0,
    inputs: {},
    fuel: {},
    packs: {},
    output: {},
    cycle: null,
});

const initialState = {
    list: STARTING_SITES.map(newSite),
    clearing: null,   // the tree-clearing click in progress: { siteId, ticksDone, ticksNeeded }
};

const findSite = (state, siteId) => state.list.find(site => site.id === siteId);

// Avoid floating-point dust (0.1 + 0.2 style) building up in fuel amounts.
const tidy = (n) => Math.round(n * 1e9) / 1e9;

const sitesSlice = createSlice({
    name: 'sites',
    initialState,
    reducers: {
        // --- Tree-clearing (D6) ---
        startClearing: (state, action) => {
            const { siteId, ticksNeeded } = action.payload;
            state.clearing = { siteId, ticksDone: 0, ticksNeeded };
        },
        advanceClearing: (state, action) => {
            if (state.clearing) state.clearing.ticksDone += action.payload ?? 1;   // hand speed (11.9c)
        },
        // The click finished and counted. treesNeeded comes from src/data/sites.js.
        countClearingClick: (state, action) => {
            const { treesNeeded } = action.payload;
            const site = findSite(state, state.clearing.siteId);
            site.clearProgress += 1;
            if (site.clearProgress >= treesNeeded) site.status = 'empty';
            state.clearing = null;
        },
        // Shoot Trees (stage 11.5+, D47): a shot clears `trees` at once (2, or 1 for the last tree).
        countShotTrees: (state, action) => {
            const { siteId, trees, treesNeeded } = action.payload;
            const site = findSite(state, siteId);
            site.clearProgress = Math.min(treesNeeded, site.clearProgress + trees);
            if (site.clearProgress >= treesNeeded) site.status = 'empty';
        },
        // The click finished but couldn't count (Axe broken, Wood full). Progress so far is kept (D18).
        stopClearing: (state) => {
            state.clearing = null;
        },

        // --- Purpose, type and recipe ---
        setPurpose: (state, action) => {
            const { siteId, purpose, machineType } = action.payload;
            const site = findSite(state, siteId);
            site.status = 'active';
            site.purpose = purpose;
            site.machineType = machineType;
        },
        setRecipe: (state, action) => {
            const { siteId, recipeId } = action.payload;
            findSite(state, siteId).recipeId = recipeId;
        },
        // Expansion (stage 8.9): a new row of `count` sites, blocked by trees, numbered on from the last.
        addSiteRow: (state, action) => {
            const next = state.list.length + 1;
            for (let i = 0; i < action.payload; i++) state.list.push(newSite({ id: next + i, blocked: true }));
        },
        // Back to an empty site (D8). The thunk checks it really is empty first.
        // A won raid (stage 11.9b, D51): the nests are gone for good; the trees remain.
        clearNest: (state, action) => {
            findSite(state, action.payload).nestCleared = true;
        },
        // A guarded site's roll (D57 step 3), made once when its row is found.
        setGuard: (state, { payload: { siteId, guard } }) => {
            findSite(state, siteId).guard = guard;
        },
        clearPurpose: (state, action) => {
            const site = findSite(state, action.payload);
            Object.assign(site, newSite({ id: site.id, blocked: false }), { clearProgress: site.clearProgress });
        },

        // --- Machines ---
        placeMachine: (state, action) => {
            findSite(state, action.payload).machines += 1;
        },
        // Removing any machine loses the cycle in progress (D18). The thunk refunds what is over the new limit.
        takeMachine: (state, action) => {
            const site = findSite(state, action.payload);
            site.machines -= 1;
            site.cycle = null;
        },

        // Steam Engines on a power site (stage 8.4). They hold no fuel and run no cycle.
        placeEngine: (state, action) => {
            const site = findSite(state, action.payload);
            site.engines = (site.engines || 0) + 1;
        },
        takeEngine: (state, action) => {
            const site = findSite(state, action.payload);
            site.engines = Math.max(0, (site.engines || 0) - 1);
        },

        // --- Buffers ---
        changeInput: (state, action) => {
            const { siteId, amount } = action.payload;
            findSite(state, siteId).input += amount;
        },
        changeFuel: (state, action) => {
            const { siteId, fuelName, amount } = action.payload;
            const site = findSite(state, siteId);
            site.fuel[fuelName] = Math.max(0, tidy((site.fuel[fuelName] || 0) + amount));
        },
        // An assembler's ingredient slot (stage 10.2), the same shape as a lab's packs.
        changeInputs: (state, action) => {
            const { siteId, itemName, amount } = action.payload;
            const site = findSite(state, siteId);
            site.inputs = site.inputs || {};
            site.inputs[itemName] = Math.max(0, (site.inputs[itemName] || 0) + amount);
        },
        changePacks: (state, action) => {
            const { siteId, itemName, amount } = action.payload;
            const site = findSite(state, siteId);
            site.packs = site.packs || {};
            site.packs[itemName] = Math.max(0, (site.packs[itemName] || 0) + amount);
        },
        changeOutput: (state, action) => {
            const { siteId, itemName, amount } = action.payload;
            const site = findSite(state, siteId);
            site.output[itemName] = (site.output[itemName] || 0) + amount;
        },

        // --- The machine cycle (machineStep in sitesThunks.js) ---
        startCycle: (state, action) => {
            findSite(state, action.payload).cycle = { work: 0 };
        },
        // Lab sites (stage 9.3): the unit remembers its research (D33).
        // advanceCycleBy: electric sites (labs, and assemblers from stage 10.3) do work that
        // depends on the power satisfaction, so the amount is passed in.
        startLabCycle: (state, action) => {
            const { siteId, research } = action.payload;
            findSite(state, siteId).cycle = { work: 0, research };
        },
        advanceCycleBy: (state, action) => {
            const { siteId, amount } = action.payload;
            const site = findSite(state, siteId);
            if (site.cycle) site.cycle.work += amount;
        },
        advanceCycle: (state, action) => {
            const site = findSite(state, action.payload);
            if (site.cycle) site.cycle.work += site.machines;
        },
        endCycle: (state, action) => {
            findSite(state, action.payload).cycle = null;
        },
    },
});

export const {
    startClearing, advanceClearing, countClearingClick, countShotTrees, stopClearing,
    setPurpose, setRecipe, clearPurpose, addSiteRow, clearNest, setGuard,
    placeMachine, takeMachine, placeEngine, takeEngine,
    changeInput, changeInputs, changeFuel, changePacks, changeOutput,
    startCycle, advanceCycle, endCycle, startLabCycle, advanceCycleBy,
} = sitesSlice.actions;

export default sitesSlice.reducer;
