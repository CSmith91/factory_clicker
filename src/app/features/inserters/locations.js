// =====================================================================
// LOCATION ADAPTER (Phase 7b)
// What an inserter can feed at a location, and how to put items there.
// Inserters only talk to this file, so they work unchanged for sites,
// patches, and later assemblers (Phase 10).
// =====================================================================
import { changeInput, changeInputs, changeFuel, changePacks } from '../sites/sitesSlice';
import { changeDrillFuel } from '../drills/drillsSlice';
import {
    recipeInput, bufferLimit, isBurner, isLabSite, isAssemblerSite, sitePacks, SCIENCE_PACKS,
    siteInputs, recipeCost, slotLimit,
} from '../sites/sitesThunks';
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

// { machines, inputName, input, limit, takesFuel, fuel, packs } or null if there is nothing to feed.
// packs (lab sites only, stage 9.2): { 'Red Science': 4 }, one entry per pack type it accepts.
// slots (assembler sites only, stage 10.4): { 'Iron Plate': { have, limit, perCraft } }, one per
// ingredient in recipe order; each has its own limit (Q10.6).
export const feedTarget = (state, loc) => {
    const where = parse(loc);
    if (where.kind === 'site') {
        const site = state.sites.list.find(s => s.id === where.id);
        if (!site || site.status !== 'active') return null;
        return {
            machines: site.machines,
            // An assembler has a slot per ingredient (slots, below), not one input.
            inputName: site.recipeId && !isAssemblerSite(site) ? recipeInput(site.recipeId).name : null,
            input: site.input,
            limit: bufferLimit(site),
            takesFuel: isBurner(site.machineType),
            fuel: site.fuel,
            packs: isLabSite(site)
                ? Object.fromEntries(SCIENCE_PACKS.map(p => [p, sitePacks(site)[p] || 0]))
                : null,
            slots: isAssemblerSite(site) && site.recipeId
                ? Object.fromEntries(Object.entries(recipeCost(site.recipeId)).map(([item, perCraft]) =>
                    [item, { have: siteInputs(site)[item] || 0, limit: slotLimit(site, item), perCraft }]))
                : null,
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

// Put `amount` of `item` into the location's input, fuel, (lab sites) packs or (assembler sites) slots.
export const deliver = (dispatch, loc, target, item, amount) => {
    const where = parse(loc);
    if (where.kind === 'site') {
        if (target === 'packs') dispatch(changePacks({ siteId: where.id, itemName: item, amount }));
        else if (target === 'slots') dispatch(changeInputs({ siteId: where.id, itemName: item, amount }));
        else if (target === 'input') dispatch(changeInput({ siteId: where.id, amount }));
        else dispatch(changeFuel({ siteId: where.id, fuelName: item, amount }));
        return;
    }
    dispatch(changeDrillFuel({ ore: where.ore, type: FED_DRILL, fuelName: item, amount }));
};
