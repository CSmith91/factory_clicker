// =====================================================================
// RESEARCH UNLOCKS ON LOAD (stage 8.5 fix, 2026-12-16)
//
// Research effects run once, when the research completes. If a later update
// adds an unlock to research the player already finished (e.g. 'Pump water'
// gained Pipe Lane in stage 8.5), the old save would never get it.
// So on load, the *idempotent* effects of every finished research are applied
// again: unlock (items/ores), unlockTool and reveal (plus its onReveal unlocks).
// Effects that stack (addStorage, mineTime) are never repeated.
// Pure: takes a loaded state, returns a new one.
// =====================================================================
import { RESEARCH_DEFS } from '../../../data/research';
import { ORE_DEFS } from '../../../data/items';

const setFlag = (slice, name, flag) =>
    slice?.[name] && !slice[name][flag] ? { ...slice, [name]: { ...slice[name], [flag]: true } } : slice;

export const syncResearchUnlocks = (state) => {
    if (!state?.unlockables) return state;
    let { ores, ingredients, tools, unlockables } = state;

    const apply = (effect) => {
        if (effect.unlock) {
            if (ORE_DEFS[effect.unlock]) ores = setFlag(ores, effect.unlock, 'unlocked');
            else ingredients = setFlag(ingredients, effect.unlock, 'unlocked');
        } else if (effect.unlockTool) {
            tools = setFlag(tools, effect.unlockTool, 'unlocked');
        } else if (effect.reveal) {
            unlockables = setFlag(unlockables, effect.reveal, 'isVisible');
            (RESEARCH_DEFS[effect.reveal]?.onReveal || []).forEach(apply);
        }
    };

    for (const [key, def] of Object.entries(RESEARCH_DEFS)) {
        if (state.unlockables[key]?.unlocked) (def.effects || []).forEach(apply);
    }
    return { ...state, ores, ingredients, tools, unlockables };
};
