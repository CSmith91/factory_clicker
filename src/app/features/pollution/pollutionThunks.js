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
//
// FOREST ABSORPTION (stage 11.2, D40/D42): the trees take from the pool, up to
//   ROW_ABSORB × rows × H ÷ (H + Wood harvested) per minute, H = ROW_HALF × rows.
// Each row of sites found adds forest; harvesting Wood thins it but never to 0.
//
// EVOLUTION (stage 11.3, D40/D43): every tick it rises by Factorio's time factor and by
// the pollution made this tick (src/data/enemies.js), each × (1 − evolution).
// =====================================================================

import { addPollution, absorbPollution, raiseEvolution } from './pollutionSlice';
import { EVOLUTION_PER_SECOND, EVOLUTION_PER_POLLUTION } from '../../../data/enemies';
import { ROW_ABSORB, ROW_HALF } from '../../../data/pollution';
import { SITES_PER_ROW } from '../../../data/sites';
import { INGREDIENT_DEFS } from '../../../data/items';
import { TICKS_PER_SECOND } from '../../engine/constants';
import { isElectric, electricSpeed } from '../power/consumers';

export const TICKS_PER_MINUTE = 60 * TICKS_PER_SECOND;

const rateOf = (type) => INGREDIENT_DEFS[type]?.pollution || 0;
const speedAt = (state, type, loc) => (isElectric(type) ? electricSpeed(state, loc) : 1);

// Everything polluting right now: [{ loc, where, machine, count, perMinute }]. Pure.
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
                out.push({ loc: `site:${site.id}`, where, machine: 'Boiler', count: site.machines, perMinute: rateOf('Boiler') * site.machines * load });
            }
            continue;
        }
        const type = site.machineType;
        if (!site.cycle || rateOf(type) === 0) continue;
        const perMinute = rateOf(type) * site.machines * speedAt(state, type, `site:${site.id}`);
        if (perMinute > 0) out.push({ loc: `site:${site.id}`, where, machine: type, count: site.machines, perMinute });
    }
    for (const [ore, groups] of Object.entries(state.drills || {})) {
        for (const [type, g] of Object.entries(groups)) {
            if (g.machines < 1 || !g.cycle || rateOf(type) === 0) continue;
            const perMinute = rateOf(type) * g.machines * speedAt(state, type, `patch:${ore}`);
            if (perMinute > 0) out.push({ loc: `patch:${ore}`, where: `${ore} patch`, machine: type, count: g.machines, perMinute });
        }
    }
    return out;
};

export const pollutionPerMinute = (state) =>
    pollutionSources(state).reduce((total, s) => total + s.perMinute, 0);

// Each source's share of the unsquashed evolution total, 0-1 each (all 0 at the start).
export const evolutionShares = (state) => {
    const from = state.pollution.evolutionFrom;
    const total = from.time + from.pollution + from.nests;
    const share = (n) => (total > 0 ? n / total : 0);
    return { time: share(from.time), pollution: share(from.pollution), nests: share(from.nests) };
};

// Rows of sites found so far (1 at the start; each expansion adds one).
export const forestRows = (state) => Math.max(1, Math.ceil((state.sites?.list?.length || 0) / SITES_PER_ROW));

// How much of its full strength the forest has left (1 → never 0).
export const forestHealth = (state) => {
    const half = ROW_HALF * forestRows(state);
    return half / (half + (state.ores?.Wood?.harvested || 0));
};

// The most the trees can absorb per minute right now.
export const absorptionPerMinute = (state) => ROW_ABSORB * forestRows(state) * forestHealth(state);

// What the trees are actually absorbing: their full capacity while there's a pool,
// otherwise only what is being made (they can't take what isn't there).
export const absorbingPerMinute = (state) => {
    const capacity = absorptionPerMinute(state);
    return state.pollution.pool > 1e-9 ? capacity : Math.min(capacity, pollutionPerMinute(state));
};

// Tick step 5b: add this tick's share of the per-minute rate to the pool, then the trees absorb.
export const advancePollution = () => (dispatch, getState) => {
    const made = pollutionPerMinute(getState()) / TICKS_PER_MINUTE;
    if (made > 0) dispatch(addPollution(made));
    dispatch(raiseEvolution({ source: 'time', amount: EVOLUTION_PER_SECOND / TICKS_PER_SECOND }));
    if (made > 0) dispatch(raiseEvolution({ source: 'pollution', amount: made * EVOLUTION_PER_POLLUTION }));
    if (getState().pollution.pool > 0) dispatch(absorbPollution(absorptionPerMinute(getState()) / TICKS_PER_MINUTE));
};
