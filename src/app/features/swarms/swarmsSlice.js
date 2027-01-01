import { createSlice } from '@reduxjs/toolkit';
import { ENEMY_DEFS } from '../../../data/enemies';

// =====================================================================
// SWARMS (stage 11.6b, D48). Saved.
//
// Each attack wave becomes a swarm that stays until it is killed (Fight Back, 11.6d):
//   list: [{ id, enemies, loc, where, target, wallTarget, lingerTicks,
//            phase, approachTicks, wallsAhead, started }]
//     enemies       [{ type, hp, closeTicks }], a mix of enemy types (D53 step 5, the user's
//                   "rainbow"); closeTicks: game ticks before this one is in its attack range
//     loc / where   where it is now ('site:1' / 'Site #1')
//     target        null, or { type, hp }: the one unit its enemies inside attack (its health
//                   also lives in health.damaged, so a reload or a hover shows the same number)
//     wallTarget    the same, for the wall its enemies at the walls attack (D53 step 4)
//     lingerTicks   null while it has something to attack; once the location is wiped out,
//                   the game ticks left before it moves on (SWARM_LINGER_SECONDS)
//     phase         'approaching' (badge only: no alert, no panel, no turrets), then 'engaged'
//     approachTicks game ticks left approaching (APPROACH_SECONDS)
//     wallsAhead    complete wall layers still between it and the place (set as it arrives)
//     started       it has dealt damage: the "Attack!" alert has gone and the panel opened
// Saves from before step 5 are converted by persistence migration 5.
// =====================================================================

export const APPROACHING = 'approaching';
export const ENGAGED = 'engaged';
export const phaseOf = (swarm) => (swarm.phase === APPROACHING ? APPROACHING : ENGAGED);
export const hasStarted = (swarm) => swarm.started !== false;

// A wave's counts by type ({ 'Small Biter': 3 }) as enemies at full health
export const enemiesFrom = (counts) => Object.entries(counts).flatMap(([type, n]) =>
    Array.from({ length: n }, () => ({ type, hp: ENEMY_DEFS[type].health, closeTicks: 0 })));

const swarmsSlice = createSlice({
    name: 'swarms',
    // panelOpen: the swarm panel under the top bar is showing (opens on each attack, 11.6d)
    initialState: { list: [], nextId: 1, panelOpen: false },
    reducers: {
        // { enemies: { 'Small Biter': 3, ... } } or, for tests, { enemy, biters: [hp, ...] }.
        // A wave (attacks.js) passes approachTicks and starts approaching. Without it the
        // swarm is already engaged and attacking, as before step 4.
        addSwarm: (state, { payload: { enemies, enemy, biters, loc, where, approachTicks } }) => {
            const approaching = approachTicks > 0;
            state.list.push({
                id: state.nextId,
                enemies: enemies ? enemiesFrom(enemies) : biters.map(hp => ({ type: enemy, hp, closeTicks: 0 })),
                loc, where, target: null, wallTarget: null, lingerTicks: null,
                phase: approaching ? APPROACHING : ENGAGED, approachTicks: approaching ? approachTicks : 0,
                wallsAhead: approaching ? null : 0, started: !approaching,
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
        setPanelOpen: (state, { payload }) => {
            state.panelOpen = payload;
        },
    },
});

export const { addSwarm, updateSwarm, removeSwarm, setPanelOpen, startAttack } = swarmsSlice.actions;
export default swarmsSlice.reducer;
