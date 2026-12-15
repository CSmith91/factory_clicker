// =====================================================================
// LOCATION ADAPTER (Phase 7b)
// What an inserter can feed at a location, and how to put items there.
// Inserters only talk to this file, so they work unchanged for sites,
// patches, and later assemblers (Phase 10).
// =====================================================================
import { changeInput, changeFuel } from '../sites/sitesSlice';
import { changeDrillFuel } from '../drills/drillsSlice';
import { recipeInput, bufferLimit, isBurner } from '../sites/sitesThunks';
import { BUFFER_PER_MACHINE } from '../../../data/sites';

export const siteKey = (id) => `site:${id}`;
export const patchKey = (ore) => `patch:${ore}`;

// The drill type inserters feed on a patch: only burner drills take fuel.
const FED_DRILL = 'Burner Drill';

const parse = (loc) => {
    const [kind, ...rest] = loc.split(':');
    const name = rest.join(':');
    return kind === 'site' ? { kind, id: Number(name) } : { kind, ore: name };
};

// { machines, inputName, input, limit, takesFuel, fuel } or null if there is nothing to feed.
export const feedTarget = (state, loc) => {
    const where = parse(loc);
    if (where.kind === 'site') {
        const site = state.sites.list.find(s => s.id === where.id);
        if (!site || site.status !== 'active') return null;
        return {
            machines: site.machines,
            inputName: site.recipeId ? recipeInput(site.recipeId).name : null,
            input: site.input,
            limit: bufferLimit(site),
            takesFuel: isBurner(site.machineType),
            fuel: site.fuel,
        };
    }
    const g = state.drills[where.ore]?.[FED_DRILL] || { machines: 0, fuel: {} };
    return {
        machines: g.machines,
        inputName: null,              // drills take no input
        input: 0,
        limit: g.machines * BUFFER_PER_MACHINE,
        takesFuel: true,
        fuel: g.fuel,
    };
};

// Put `amount` of `item` into the location's input or fuel.
export const deliver = (dispatch, loc, target, item, amount) => {
    const where = parse(loc);
    if (where.kind === 'site') {
        dispatch(target === 'input'
            ? changeInput({ siteId: where.id, amount })
            : changeFuel({ siteId: where.id, fuelName: item, amount }));
        return;
    }
    dispatch(changeDrillFuel({ ore: where.ore, type: FED_DRILL, fuelName: item, amount }));
};
