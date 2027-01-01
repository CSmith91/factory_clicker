import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// POLLUTION (Phase 11, D40/D41). Saved.
//
//   pool   pollution not yet absorbed. Trees absorb from it (stage 11.2) and
//          attacks will spend it (stage 11.4).
//   made      all pollution ever made, for the Pollution screen (and evolution, 11.3)
//   absorbed  all pollution the trees ever absorbed (stage 11.2)
//   evolution 0 to 1, only rises (stage 11.3, D43): each increase × (1 − evolution), as in Factorio
//   evolutionFrom  each source's UNsquashed total (time, pollution, nests), for the shares on
//                  the screen (Factorio shows each source's percent of the unsquashed total)
//   lastAttack     { tick, loc, where, biters, enemies } of the latest wave, or null (stage 11.4,
//                  D44): biters is how many enemies; enemies (D53 step 5) their counts by type
//   nextWave       { size, enemies } rolled ahead (D53 step 5, user's choice), or null until
//                  the tick rolls it; re-rolled when evolution makes the wave bigger
//   attacks        how many waves have set off
//
// The rate per minute is not stored: pollutionSources() works it out from what
// the machines are doing, so the screen and the tick always agree.
// =====================================================================

const pollutionSlice = createSlice({
    name: 'pollution',
    initialState: { pool: 0, made: 0, absorbed: 0, evolution: 0, evolutionFrom: { time: 0, pollution: 0, nests: 0 },
        lastAttack: null, attacks: 0, nextWave: null,
        armed: false },   // the player has owned a weapon: attacks can begin (2026-12-30)
    reducers: {
        addPollution: (state, { payload: amount }) => {
            state.pool += amount;
            state.made += amount;
        },
        // Trees take from the pool (stage 11.2); never more than is there.
        absorbPollution: (state, { payload: amount }) => {
            const taken = Math.min(state.pool, amount);
            state.pool -= taken;
            state.absorbed += taken;
        },
        // A wave takes its biters' cost from the pool (stage 11.4)
        spendPollution: (state, { payload: amount }) => {
            state.pool = Math.max(0, state.pool - amount);
        },
        // Once only: the first Pistol was crafted, so attacks can begin. Saved, so losing
        // the Pistol on death doesn't stop them.
        markArmed: (state) => { state.armed = true; },
        setNextWave: (state, { payload }) => { state.nextWave = payload; },
        recordAttack: (state, { payload }) => {
            state.lastAttack = payload;
            state.attacks += 1;
        },
        // source: 'time' | 'pollution' | 'nests'; amount: the unsquashed increase
        raiseEvolution: (state, { payload: { source, amount } }) => {
            state.evolution += amount * (1 - state.evolution);
            state.evolutionFrom[source] += amount;
        },
    },
});

export const { addPollution, absorbPollution, raiseEvolution, spendPollution, recordAttack, markArmed, setNextWave } = pollutionSlice.actions;
export default pollutionSlice.reducer;
