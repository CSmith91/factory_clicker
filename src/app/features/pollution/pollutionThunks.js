// =====================================================================
// POLLUTION MADE: tick step 5b (Phase 11 stage 11.1, D40/D41)
//
// Each polluting machine has `pollution` in src/data/items.js: Factorio's value, per
// minute at full work. Like Factorio, pollution follows the work actually done (D41):
//   - furnaces, burner drills and assemblers: only while a cycle runs;
//   - electric machines: × their power speed (0 off the network, else satisfaction);
//   - boilers: × their load (the power this site makes ÷ what its boilers could burn),
//     so a boiler at half load makes half its 30/min.
// Runs after the machines (step 5), so it sees what worked this tick.
// =====================================================================

import { addPollution } from './pollutionSlice';
import { INGREDIENT_DEFS } from '../../../data/items';
import { TICKS_PER_SECOND } from '../../engine/constants';
import { isElectric, electricSpeed } from '../power/consumers';

export const TICKS_PER_MINUTE = 60 * TICKS_PER_SECOND;

const rateOf = (type) => INGREDIENT_DEFS[type]?.pollution || 0;
const speedAt = (state, type, loc) => (isElectric(type) ? electricSpeed(state, loc) : 1);

// Everything polluting right now: [{ where, machine, count, perMinute }]. Pure.
export const pollutionSources = (state) => {
    const out = [];
    for (const site of state.sites?.list || []) {
        if (site.status !== 'active' || site.machines < 1) continue;
        const where = `Site #${site.id}`;
        if (site.purpose === 'power') {
            const boiler = INGREDIENT_DEFS['Boiler'];
            const kW = state.power?.sites?.[site.id]?.output || 0;
            if (kW > 0 && rateOf('Boiler') > 0) {
                const load = Math.min(1, kW / (site.machines * boiler.energyUse));
                out.push({ where, machine: 'Boiler', count: site.machines, perMinute: rateOf('Boiler') * site.machines * load });
            }
            continue;
        }
        const type = site.machineType;
        if (!site.cycle || rateOf(type) === 0) continue;
        const perMinute = rateOf(type) * site.machines * speedAt(state, type, `site:${site.id}`);
        if (perMinute > 0) out.push({ where, machine: type, count: site.machines, perMinute });
    }
    for (const [ore, groups] of Object.entries(state.drills || {})) {
        for (const [type, g] of Object.entries(groups)) {
            if (g.machines < 1 || !g.cycle || rateOf(type) === 0) continue;
            const perMinute = rateOf(type) * g.machines * speedAt(state, type, `patch:${ore}`);
            if (perMinute > 0) out.push({ where: `${ore} patch`, machine: type, count: g.machines, perMinute });
        }
    }
    return out;
};

export const pollutionPerMinute = (state) =>
    pollutionSources(state).reduce((total, s) => total + s.perMinute, 0);

// Tick step 5b: add this tick's share of the per-minute rate to the pool.
export const advancePollution = () => (dispatch, getState) => {
    const made = pollutionPerMinute(getState()) / TICKS_PER_MINUTE;
    if (made > 0) dispatch(addPollution(made));
};
