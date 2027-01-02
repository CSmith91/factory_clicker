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
import { BUFFER_PER_MACHINE, INSERTERS_PER_UNIT_PER_BAND } from '../../../data/sites';
import { defencesAt, addTurretMagazines } from '../defences/defencesSlice';
import { turretAmmoLimit } from '../defences/defencesThunks';
import { magazineSize } from '../player/playerThunks';

export const siteKey = (id) => `site:${id}`;
export const patchKey = (ore) => `patch:${ore}`;

// The drill type inserters feed on a patch: only burner drills take fuel.
const FED_DRILL = 'Burner Drill';

// 'site:1' → 'Site #1', 'patch:Stone' → 'Stone patch' (the same names the attack alerts use)
export const whereOf = (loc) => {
    const [kind, name] = loc.split(':');
    return kind === 'site' ? `Site #${name}` : `${name} patch`;
};

const parse = (loc) => {
    const [kind, ...rest] = loc.split(':');
    const name = rest.join(':');
    return kind === 'site' ? { kind, id: Number(name) } : { kind, ore: name };
};

// { machines, inputName, input, limit, takesFuel, fuel, packs } or null if there is nothing to feed.
// packs (lab sites only, stage 9.2): { 'Red Science': 4 }, one entry per pack type it accepts.
// slots (assembler sites only, stage 10.4): { 'Iron Plate': { have, limit, perCraft } }, one per
// ingredient in recipe order; each has its own limit (Q10.6).
// ammo (D53 step 3, wherever Gun Turrets are placed): { item, have, limit }, the turrets'
// shared magazine slot; item is null while it is empty.
export const feedTarget = (state, loc) => {
    const target = machineTarget(state, loc);
    return target && { ...target, ammo: turretAmmo(state, loc) };
};

const turretAmmo = (state, loc) => {
    const limit = turretAmmoLimit(state, loc);
    if (limit < 1) return null;
    const { ammo } = defencesAt(state, loc);
    return { item: ammo.item, have: ammo.count, limit };
};

const machineTarget = (state, loc) => {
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

// Inserter bands (D55, replaces D19's "no cap per location"). The units inserters feed here:
// an active site's machines (a Power site counts its Boilers, not its Steam Engines), a
// patch's Burner Drills (electric drills take nothing), and Gun Turrets anywhere. Each band
// may hold INSERTERS_PER_UNIT_PER_BAND inserters per unit, so a new band (Long, then Filter
// Inserters) is the way to feed a place faster. A place over its cap (an old save, or a
// machine removed) keeps its inserters; only adding more is refused.
export const fedUnits = (state, loc) =>
    (machineTarget(state, loc)?.machines || 0) + defencesAt(state, loc).turrets;
export const inserterCap = (state, loc) => INSERTERS_PER_UNIT_PER_BAND * fedUnits(state, loc);

// Whether a patch's Inserters rows show (user's rule, 2027-01-01): only while there is
// something to feed, i.e. burner drills (fuel) or Gun Turrets (ammo), so a patch with only
// electric drills hides them, and a water or oil patch shows them once turrets go on.
// Inserters already placed keep the rows showing, so they can always be taken off.
export const patchNeedsInserters = (state, ore) =>
    (state.drills[ore]?.[FED_DRILL]?.machines || 0) > 0
    || turretAmmoLimit(state, patchKey(ore)) > 0
    || Object.values(state.inserters[patchKey(ore)] || {}).some(g => g.count > 0);

// Put `amount` of `item` into the location's input, fuel, (lab sites) packs, (assembler sites)
// slots, or (D53) turret ammo, in whole magazines.
export const deliver = (dispatch, loc, target, item, amount) => {
    if (target === 'ammo') {
        dispatch(addTurretMagazines({ loc, item, amount, magazineSize: magazineSize(item) }));
        return;
    }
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
