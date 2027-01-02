// =====================================================================
// A SITE'S GUARD (D57 step 3, the user's rules). Pure.
//
// Each guarded site (rows NEST_FIRST_ROW+, nestsForRow(row) nests) is rolled ONCE, when its row
// is found, with the evolution at that moment, and the result is saved on the site
// (site.guard). Like a rogue-like room, it never re-rolls and its worms never grow.
//   - Each nest is a Biter Nest until spitters appear in Factorio's spawn table (SPAWN_WEIGHTS,
//     past evolution 0.25); from then on it is a Spitter Nest SPITTER_NEST_CHANCE (50%) of the time.
//   - From WORM_FIRST_SITE (site 9; sites 7 and 8 have nests only) each nest has a worm
//     wormChance(evolution) of the time (0.25 + evolution), at most WORMS_PER_NEST.
//   - A worm is the biggest size its row and the evolution allow (WORM_DEFS firstRow and
//     evolution: small row 3; medium row 5 and 0.3; big row 8 and 0.5; behemoth row 11 and 0.9).
// A guard is { nests: ['Biter Nest', 'Spitter Nest'], worms: ['Small Worm'] }.
// =====================================================================
import { siteRow } from '../../selectors';
import {
    NEST_DEFS, WORM_DEFS, SPAWN_WEIGHTS, nestsForRow, WORMS_PER_NEST, SPITTER_NEST_CHANCE,
    WORM_FIRST_SITE, wormChance,
} from '../../../data/enemies';
import { weightAt, enemyName } from '../pollution/waveMix';

export const NEST_ORDER = Object.keys(NEST_DEFS);
export const WORM_ORDER = Object.keys(WORM_DEFS);

// Whether spitters have appeared in the spawn table at this evolution (Small Spitter from 0.25+)
export const spittersAppear = (evolution) => Object.entries(SPAWN_WEIGHTS.spitterNest)
    .some(([type, points]) => type.includes('Spitter') && weightAt(points, evolution) > 0);

// The biggest worm a site in this row may have at this evolution, or null
export const wormSize = (row, evolution) =>
    [...WORM_ORDER].reverse().find(type => row >= WORM_DEFS[type].firstRow && evolution >= WORM_DEFS[type].evolution) || null;

// `random` returns [0, 1), so tests can choose the rolls. null if the site has no nests.
export const rollGuard = (siteId, evolution, random = Math.random) => {
    const row = siteRow(siteId);
    const count = nestsForRow(row);
    if (count < 1) return null;
    const spitters = spittersAppear(evolution);
    const nests = Array.from({ length: count }, () =>
        spitters && random() < SPITTER_NEST_CHANCE ? 'Spitter Nest' : 'Biter Nest');
    const worm = siteId >= WORM_FIRST_SITE ? wormSize(row, evolution) : null;
    const worms = [];
    if (worm) {
        for (let i = 0; i < count * WORMS_PER_NEST; i++) if (random() < wormChance(evolution)) worms.push(worm);
    }
    return { nests, worms };
};

// A guarded site that hasn't been rolled yet: found before step 3 (save v7 rolls these), or
// added some other way. Sites the player has cleared of nests need none.
export const needsGuard = (site) =>
    site.status === 'blocked' && !site.nestCleared && !site.guard && nestsForRow(siteRow(site.id)) >= 1;

// The sites list with a guard rolled for each site that needs one (save migration 7)
export const withGuards = (sites, evolution, random = Math.random) =>
    sites.map(site => (needsGuard(site) ? { ...site, guard: rollGuard(site.id, evolution, random) } : site));

// A site's guard as before step 3, for a site somehow without one: Biter Nests and no worms.
// The same object each time for a site, so the tile's selector doesn't see a change every tick.
const defaults = new Map();
export const defaultGuard = (siteId) => {
    if (!defaults.has(siteId)) defaults.set(siteId, { nests: Array(nestsForRow(siteRow(siteId))).fill('Biter Nest'), worms: [] });
    return defaults.get(siteId);
};

// { 'Biter Nest': 2 } and the like, in data order
const countsOf = (list, order) => Object.fromEntries(
    order.map(type => [type, list.filter(t => t === type).length]).filter(([, n]) => n > 0));

const joinAnd = (parts) => (parts.length < 2 ? (parts[0] || '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

// "2 Biter Nests and 1 Spitter Nest", from a guard's nests list
export const describeNests = (nests) => joinAnd(Object.entries(countsOf(nests, NEST_ORDER))
    .map(([type, n]) => `${n} ${type}${n === 1 ? '' : 's'}`));

// "1 small worm", or "no worms", from a guard's worms list
export const describeWorms = (worms) => joinAnd(Object.entries(countsOf(worms, WORM_ORDER))
    .map(([type, n]) => `${n} ${enemyName(type, n)}`)) || 'no worms';
