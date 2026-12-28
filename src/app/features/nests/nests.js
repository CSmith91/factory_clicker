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
// Nothing is stored for a guarded site until a raid starts, so old saves need no migration:
// their row-3+ sites become guarded (tree progress kept).
// =====================================================================

import { siteRow } from '../../selectors';
import { NEST_DEFS, nestsForRow } from '../../../data/enemies';

export const NEST = 'Biter Nest';
const DEF = NEST_DEFS[NEST];

const between = ([atZero, atOne], evolution) => atZero + (atOne - atZero) * Math.min(1, Math.max(0, evolution));
export const nestHealth = (evolution) => between(DEF.health, evolution);
export const spawnSeconds = (evolution) => between(DEF.spawnSeconds, evolution);

// The Biter Nests guarding a site, or null: { nests (how many), health (each, now) }
export const nestAt = (state, siteId) => {
    const site = state.sites.list.find(s => s.id === siteId);
    if (!site || site.status !== 'blocked' || site.nestCleared) return null;
    const nests = nestsForRow(siteRow(siteId));
    if (nests < 1) return null;
    return { nests, health: nestHealth(state.pollution.evolution) };
};

export const NEST_BLOCKS = 'Biter Nests guard this site. Raid them before clearing the trees.';
