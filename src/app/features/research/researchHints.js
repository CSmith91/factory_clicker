// =====================================================================
// RESEARCH HINTS (2026-12-30, user's choice): what to do when the Research screen is empty.
//
// An empty screen is a dead end, so instead of "Nothing to research right now" it says
// what would reveal the next research. The hint is built from the same visibleWhen
// conditions that reveal it (and visibilityOf for lab research), so it can never disagree
// with the game.
//
// Each condition type has a describer: a sentence, or null when it can't be hinted yet
// (an ore not yet found, a Lab not yet unlocked, a research that is itself hidden).
// Of the hidden research whose unmet conditions can all be described, the one with the
// fewest unmet conditions wins (ties: the order in research.js), and its first unmet
// condition is the hint.
// =====================================================================
import { RESEARCH_DEFS } from '../../../data/research';
import { conditionMet, visibilityOf } from './researchThunks';

const oreFound = (state, ore) => Boolean(state.ores[ore]?.unlocked);
const owned = (state, item) => Boolean(state.ores[item]?.unlocked || state.ingredients[item]?.unlocked);

const DESCRIBE = {
    harvestedAtLeast: (state, [ore]) => (oreFound(state, ore) ? `Keep collecting ${ore}.` : null),
    patchSizeAtMost: (state, [ore]) => (oreFound(state, ore) ? `Keep mining ${ore}.` : null),
    countAtLeast: (state, [item, n]) => (owned(state, item) ? `Get ${n} ${item}.` : null),
    powerCapacityAtLeast: () => 'Get power running: a Boiler with fuel and water, and a Steam Engine.',
    placedAtLeast: (state, [type]) => (owned(state, type) ? `Place a ${type} at a site.` : null),
    allSitesActive: () => 'Put every site to work: none left covered in trees or empty.',
    laneCapReached: () => 'Own as many of a lane type (Belt, Pipe or Pole Lanes) as you can store.',
    oreAtStorageCap: () => 'Fill your storage with an ore.',
    labSitePlaced: (state) => {
        if (!state.unlockables.labs?.unlocked) return null;
        const free = state.sites.list.some(site => site.status === 'empty');
        return free
            ? 'Labs do research now. Set a site to Lab, place a Lab and load Red Science into it.'
            : 'Labs do research now, but every site is in use. Take the machines off one to free it, then set it to Lab, place a Lab and load Red Science.';
    },
    siteCleared: (state, n) => `Clear the trees at Site #${n}.`,
    researched: (state, key) => (state.unlockables[key]?.isVisible ? `Research ${RESEARCH_DEFS[key].title}.` : null),
};

const describe = (state, condition) => {
    const [type, args] = Object.entries(condition)[0];
    return DESCRIBE[type] ? DESCRIBE[type](state, args) : null;
};

// The hint, or null when nothing hidden can be hinted (e.g. everything is researched).
export const researchHint = (state) => {
    let best = null;
    for (const [key, def] of Object.entries(RESEARCH_DEFS)) {
        const r = state.unlockables[key];
        const conditions = visibilityOf(def);
        if (!r || r.isVisible || r.unlocked || !conditions?.length) continue;
        const unmet = conditions.filter(c => !conditionMet(state, c));
        if (unmet.length === 0) continue;   // revealed on the next tick
        const texts = unmet.map(c => describe(state, c));
        if (texts.some(t => t === null)) continue;
        if (!best || unmet.length < best.unmet) best = { unmet: unmet.length, text: texts[0] };
    }
    return best?.text || null;
};
