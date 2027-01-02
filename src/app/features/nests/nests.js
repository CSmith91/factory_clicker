// =====================================================================
// NESTS (stage 11.9, D51)
//
// Every site in rows NEST_FIRST_ROW (3) and beyond is guarded by Biter Nests until the
// player wins a raid there (11.9b): nestsForRow(row) of them (row 3: 1, row 4: 2...).
// A guarded site can't have its trees cleared or shot. Winning sets site.nestCleared, and the
// site carries on as an ordinary tree-blocked site. Nests drop nothing and never return.
//
// Nest health and spawn time follow evolution, in proportion (D51):
//   health 350 at evolution 0 → 3,500 at 1; a new biter every 6 s → 2.5 s.
// Which nests and worms guard a site is rolled once when its row is found (D57 step 3,
// guard.js) and saved as site.guard; save v7 rolls the older saves' guarded sites.
// =====================================================================

import { siteRow } from '../../selectors';
import { NEST_DEFS, nestsForRow } from '../../../data/enemies';
import { setGuard } from '../sites/sitesSlice';
import { defaultGuard, needsGuard, rollGuard } from './guard';

export const NEST = 'Biter Nest';

// Until step 4 (D57) reshapes the raid, it is still fought against Small Biters only;
// then each nest spawns from its own table (NEST_DEFS[type].spawns).
export const RAID_UNIT = 'Small Biter';

const between = ([atZero, atOne], evolution) => atZero + (atOne - atZero) * Math.min(1, Math.max(0, evolution));
export const nestHealth = (evolution, type = NEST) => between(NEST_DEFS[type].health, evolution);
export const spawnSeconds = (evolution, type = NEST) => between(NEST_DEFS[type].spawnSeconds, evolution);

// What guards a site, or null: { nests (how many), types (each nest's type), worms (each
// worm's type), health (each nest's, now) }
export const nestAt = (state, siteId) => {
    const site = state.sites.list.find(s => s.id === siteId);
    if (!site || site.status !== 'blocked' || site.nestCleared) return null;
    if (nestsForRow(siteRow(siteId)) < 1) return null;
    const guard = site.guard || defaultGuard(siteId);
    return { nests: guard.nests.length, types: guard.nests, worms: guard.worms, health: nestHealth(state.pollution.evolution) };
};

// Roll a guard for every guarded site that has none yet (a row just found), with the evolution now.
export const rollGuards = () => (dispatch, getState) => {
    const state = getState();
    for (const site of state.sites.list.filter(needsGuard)) {
        dispatch(setGuard({ siteId: site.id, guard: rollGuard(site.id, state.pollution.evolution) }));
    }
};

export const NEST_BLOCKS = 'Biter Nests guard this site. Raid them before clearing the trees.';
