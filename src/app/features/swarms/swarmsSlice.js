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
//
// The approach (D53 step 4): a new wave goes through four phases (swarms.js):
//     phase         'approaching' -> 'closing' -> 'walls' -> 'inside'
//     approachTicks game ticks left approaching (badge only: no alert, no panel, no turrets)
//     closeTicks    game ticks left closing in through turret range (+ partial-wall delay)
//     wallsAhead    complete wall layers still between it and the place, once at the walls
//     started       it has dealt damage: the "Attack!" alert has gone and the panel opened
// Swarms saved before step 4 have none of these: they count as inside and started.
// =====================================================================

export const APPROACHING = 'approaching';
export const CLOSING = 'closing';
export const AT_WALLS = 'walls';
export const INSIDE = 'inside';
export const phaseOf = (swarm) => swarm.phase || INSIDE;
export const hasStarted = (swarm) => swarm.started !== false;

const swarmsSlice = createSlice({
    name: 'swarms',
    // panelOpen: the swarm panel under the top bar is showing (opens on each new wave, 11.6d)
    initialState: { list: [], nextId: 1, panelOpen: false },
    reducers: {
        // A wave (attacks.js) passes approachTicks and starts approaching. Without it the swarm
        // is already inside and attacking, as before step 4 (tests and old saves).
        addSwarm: (state, { payload: { enemy, biters, loc, where, approachTicks } }) => {
            const approaching = approachTicks > 0;
            state.list.push({
                id: state.nextId, enemy, biters, loc, where, target: null, lingerTicks: null,
                phase: approaching ? APPROACHING : INSIDE, approachTicks: approaching ? approachTicks : 0,
                closeTicks: 0, wallsAhead: null, started: !approaching,
            });
            state.nextId += 1;
            if (!approaching) state.panelOpen = true;
        },
        // Its first damage (D53 step 4): the panel opens, as it used to when a wave formed
        startAttack: (state, { payload: id }) => {
            const swarm = state.list.find(s => s.id === id);
            if (!swarm) return;
            swarm.started = true;
            state.panelOpen = true;
        },
        updateSwarm: (state, { payload: { id, changes } }) => {
            const swarm = state.list.find(s => s.id === id);
            if (swarm) Object.assign(swarm, changes);
        },
        removeSwarm: (state, { payload: id }) => {
            state.list = state.list.filter(s => s.id !== id);
            if (!state.list.some(hasStarted)) state.panelOpen = false;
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

export const { addSwarm, updateSwarm, removeSwarm, hitBiter, setPanelOpen, startAttack } = swarmsSlice.actions;
export default swarmsSlice.reducer;
