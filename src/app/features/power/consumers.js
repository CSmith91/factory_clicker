// =====================================================================
// ELECTRIC CONSUMERS (Phase 8 stage 8.7)
//   - an electric machine is one with `energy` in the data (Inserter, Electric Drill...);
//   - it runs only at a location connected to the network: enough Pole Lanes attached
//     (Q8.14: 1 lane = 50 poles); no grace period for older saves (Q8.8);
//   - connected machines run at the network's satisfaction (Q8.2: slow in proportion);
//   - demand: each connected machine draws energy.active while working, energy.idle otherwise.
//   - Labs (stage 9.2) and Assembling Machines (stage 10.3) on their sites count too; they
//     work while the site's cycle runs.
// Location keys are written out ('site:1', 'patch:Stone') rather than imported from
// inserters/locations.js, to avoid an import cycle (locations → sitesThunks → here).
// =====================================================================

import { INGREDIENT_DEFS } from '../../../data/items';
import { selectPoleLanesNeeded } from '../../selectors';
import { attachedCount } from '../attachments/attachmentsThunks';

export const POLE_LANE = 'Pole Lane';

// Site purposes whose machines draw power (Labs, Assembling Machines).
const SITE_CONSUMERS = ['lab', 'assembler'];

export const isElectric = (type) => Boolean(INGREDIENT_DEFS[type]?.energy);

// Is this location connected to the power network?
export const isPowered = (state, loc) => attachedCount(state, loc, POLE_LANE) >= selectPoleLanesNeeded(state, loc);

// How fast an electric machine here works this tick: 0 if unconnected, else the satisfaction.
export const electricSpeed = (state, loc) => (isPowered(state, loc) ? state.power?.satisfaction ?? 1 : 0);

const draw = (type, count, working) => count * (working ? INGREDIENT_DEFS[type].energy.active : INGREDIENT_DEFS[type].energy.idle);

// kW wanted by every connected electric machine, from what they are doing now.
export const consumerDemand = (state) => {
    let kW = 0;
    for (const [ore, groups] of Object.entries(state.drills || {})) {
        if (!isPowered(state, `patch:${ore}`)) continue;
        for (const [type, g] of Object.entries(groups)) {
            if (isElectric(type) && g.machines > 0) kW += draw(type, g.machines, Boolean(g.cycle));
        }
    }
    for (const site of state.sites?.list || []) {
        if (!SITE_CONSUMERS.includes(site.purpose) || site.machines < 1 || !isElectric(site.machineType)) continue;
        if (isPowered(state, `site:${site.id}`)) kW += draw(site.machineType, site.machines, Boolean(site.cycle));
    }
    for (const [loc, groups] of Object.entries(state.inserters || {})) {
        if (!isPowered(state, loc)) continue;
        for (const [type, g] of Object.entries(groups)) {
            if (isElectric(type) && g.count > 0) kW += draw(type, g.count, Boolean(g.swing));
        }
    }
    return kW;
};

// Should this location show its Power connection box? (User's design, 2026-12-28.)
//   - always on a site whose machine type is electric (Assembler, Lab, Electric Furnace),
//     even with none placed, because everything it holds runs on power;
//   - elsewhere (stone and steel furnace sites, ore patches) once something electric is
//     there: an electric inserter, or an Electric Drill on a patch;
//   - and while any Pole Lane is still attached, so it can always be taken back.
export const needsPowerConnection = (state, loc) => {
    const [kind, ...rest] = loc.split(':');
    const site = kind === 'site' && state.sites.list.find(s => s.id === Number(rest.join(':')));
    return Boolean(site && isElectric(site.machineType))
        || hasElectricMachines(state, loc)
        || attachedCount(state, loc, POLE_LANE) > 0;
};

// Does this location have electric machines that want power? (For the "No power" notes.)
export const hasElectricMachines = (state, loc) => {
    const [kind, ...rest] = loc.split(':');
    const name = rest.join(':');
    const inserters = Object.entries(state.inserters[loc] || {}).some(([type, g]) => isElectric(type) && g.count > 0);
    const drills = kind === 'patch' && Object.entries(state.drills[name] || {}).some(([type, g]) => isElectric(type) && g.machines > 0);
    const site = kind === 'site' && state.sites.list.find(s => s.id === Number(name));
    const machines = Boolean(site) && SITE_CONSUMERS.includes(site.purpose) && site.machines > 0;
    return inserters || drills || machines;
};
