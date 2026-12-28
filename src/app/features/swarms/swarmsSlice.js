import { createSlice } from '@reduxjs/toolkit';

// =====================================================================
// SWARMS (stage 11.6b, D48). Saved.
//
// Each attack wave becomes a swarm that stays until it is killed (Fight Back, 11.6d):
//   list: [{ id, enemy, biters: [hp, ...], loc, where, target, lingerTicks }]
//     loc / where   where it is now ('site:1' / 'Site #1')
//     target        null, or { type, hp }: the one unit it is attacking (its health also lives
//                   in health.damaged, so a reload or a hover shows the same number)
//     lingerTicks   null while it has something to attack; once the location is wiped out,
//                   the game ticks left before it moves on (SWARM_LINGER_SECONDS)
// =====================================================================

const swarmsSlice = createSlice({
    name: 'swarms',
    // panelOpen: the swarm panel under the top bar is showing (opens on each new wave, 11.6d)
    initialState: { list: [], nextId: 1, panelOpen: false },
    reducers: {
        addSwarm: (state, { payload: { enemy, biters, loc, where } }) => {
            state.list.push({ id: state.nextId, enemy, biters, loc, where, target: null, lingerTicks: null });
            state.nextId += 1;
            state.panelOpen = true;
        },
        updateSwarm: (state, { payload: { id, changes } }) => {
            const swarm = state.list.find(s => s.id === id);
            if (swarm) Object.assign(swarm, changes);
        },
        removeSwarm: (state, { payload: id }) => {
            state.list = state.list.filter(s => s.id !== id);
            if (state.list.length === 0) state.panelOpen = false;
        },
        // Fight Back (11.6d): one shot hits the weakest biter; at 0 HP it dies.
        hitBiter: (state, { payload: { id, damage } }) => {
            const swarm = state.list.find(s => s.id === id);
            if (!swarm || swarm.biters.length === 0) return;
            let weakest = 0;
            swarm.biters.forEach((hp, i) => { if (hp < swarm.biters[weakest]) weakest = i; });
            swarm.biters[weakest] -= damage;
            if (swarm.biters[weakest] <= 0) swarm.biters.splice(weakest, 1);
        },
        setPanelOpen: (state, { payload }) => {
            state.panelOpen = payload;
        },
    },
});

export const { addSwarm, updateSwarm, removeSwarm, hitBiter, setPanelOpen } = swarmsSlice.actions;
export default swarmsSlice.reducer;
