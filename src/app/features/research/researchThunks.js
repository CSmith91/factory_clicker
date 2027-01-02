// =====================================================================
// RESEARCH, TOOLS AND CHEATS (Phase 5)
//
//   applyResearch(key)          the player clicks a research (replaces OldApp.onUnlock's 220-line switch)
//   checkResearchVisibility()   reveals research whose visibleWhen conditions now hold
//                               (simulateTick step 7; replaces the useEffect in pre-redux/snippets.js)
//   repairTool(toolName)        old onRepair
//   cheatAdd(itemName)          old onCheat (test/speed mode only)
//
// What each research does is DATA (src/data/research.js: effects, visibleWhen,
// onReveal). This file is the small engine that reads it, so a new research
// is a data entry, not new code here.
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { EXPANSION_RESEARCH, EXPANSION_UNLOCKED_ALERT } from '../expansion/expansionThunks';
import { unlockItem, setVisibility } from './researchSlice';
import { unlock as unlockOre } from '../ores/oresSlice';
import { unlock as unlockIngredient } from '../ingredients/ingredientsSlice';
import { unlockTool, resetDurability } from '../tools/toolsSlice';
import { addStorage, multiplyStorage } from '../storage/storageSlice';
import { multiplyMineTime, multiplyToolWear } from '../modifiers/modifiersSlice';
import { itemCount, changeInventory, changeAll } from '../../inventory';
import { RESEARCH_DEFS } from '../../../data/research';
import { TOOL_DEFS } from '../../../data/tools';
import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';
import { getStorageLimit } from '../../selectors';

const CHEAT_AMOUNT = 50; // from the old onCheat

// Lane items, for the lane-cap condition (Belt, Pipe and Pole Lanes)
const LANE_TYPES = Object.keys(INGREDIENT_DEFS).filter(name => {
    const d = INGREDIENT_DEFS[name];
    return d.isBelt || d.isPipeLane || d.isPoleLane;
});

// ---------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------
const reveal = (dispatch, key) => {
    dispatch(setVisibility({ key, isVisible: true }));
    for (const effect of RESEARCH_DEFS[key]?.onReveal || []) applyEffect(dispatch, effect);
};

export const applyEffect = (dispatch, effect) => {
    if (effect.unlock) {
        dispatch(ORE_DEFS[effect.unlock]
            ? unlockOre({ itemName: effect.unlock })
            : unlockIngredient({ itemName: effect.unlock }));
    } else if (effect.reveal) {
        reveal(dispatch, effect.reveal);
    } else if (effect.unlockTool) {
        dispatch(unlockTool({ toolName: effect.unlockTool }));
    } else if (effect.addStorage) {
        dispatch(addStorage(effect.addStorage));
    } else if (effect.mineTime) {
        dispatch(multiplyMineTime(effect.mineTime));
    } else if (effect.toolWear) {
        dispatch(multiplyToolWear(effect.toolWear));   // stage 9.4 Steel Tools: { Hammer: 0.2 }
    } else if (effect.laneCap) {
        dispatch(multiplyStorage({ Lanes: effect.laneCap }));   // stage 8.9: every lane type's cap
    } else if (effect.bulkAdd) {
        // D47: nothing to store. The bulk amounts are read from the researched entries (selectBulkAmounts).
    } else if (effect.ammoDamage || effect.turretDamage || effect.shootingSpeed) {
        // Nothing to store either: combat/bonuses.js reads them from the researched entries.
    } else {
        console.warn('Unknown research effect:', effect);
    }
};

// ---------------------------------------------------------------------
// Conditions (visibleWhen): every condition listed must hold
// ---------------------------------------------------------------------
const CONDITIONS = {
    harvestedAtLeast: (state, [ore, n]) => (state.ores[ore]?.harvested || 0) >= n,
    patchSizeAtMost:  (state, [ore, n]) => state.ores[ore]?.patch !== undefined && state.ores[ore].patch.size <= n,
    countAtLeast:     (state, [item, n]) => itemCount(state, item) >= n,
    // Stage 8.7 (Q8.13): the network can make at least n kW (a fuelled, watered boiler with an engine)
    powerCapacityAtLeast: (state, n) => (state.power?.capacity || 0) >= n,
    // Stage 8.7 (Q8.5): at least n of an inserter type placed; where = 'site' (sites only) or 'any'
    placedAtLeast: (state, [type, n, where = 'any']) =>
        Object.entries(state.inserters || {})
            .filter(([loc]) => where === 'any' || loc.startsWith(`${where}:`))
            .reduce((sum, [, groups]) => sum + (groups[type]?.count || 0), 0) >= n,
    // Stage 8.9 (Q8.16): every site has a purpose (none blocked by trees or empty)
    allSitesActive:   (state) => state.sites.list.every(site => site.status === 'active'),
    // Stage 8.9 (Q8.16d): the player owns as many of some lane type as its cap allows
    laneCapReached:   (state) => LANE_TYPES.some(name =>
        (state.ingredients[name]?.count || 0) >= getStorageLimit(state.storage, name)),
    // Stage 9.4 (Steel Chests, user's design): some ore in the inventory is at its storage cap
    oreAtStorageCap:  (state) => Object.keys(ORE_DEFS).some(name =>
        (state.ores[name]?.count || 0) >= getStorageLimit(state.storage, name)),
    // Stage 9.3 (D33): a site has been set to Lab
    labSitePlaced:    (state) => state.sites.list.some(site => site.purpose === 'lab'),
    // Stage 11.5 (D40): site n's trees are cleared (it is empty or in use)
    siteCleared:      (state, n) => state.sites.list.some(site => site.id === n && site.status !== 'blocked'),
    // Another research is done, e.g. { researched: 'lanes1' }
    researched:       (state, key) => Boolean(state.unlockables[key]?.unlocked),
};

export const conditionMet = (state, condition) =>
    Object.entries(condition).every(([type, args]) => {
        if (!CONDITIONS[type]) {
            console.warn('Unknown research condition:', type);
            return false;
        }
        return CONDITIONS[type](state, args);
    });

// Pack researches (D32/D33) have no visibleWhen: they appear once a Lab site exists
// and everything in `requires` is researched.
export const visibilityOf = (def) => (def.units
    ? [{ labSitePlaced: true }, ...(def.requires || []).map(key => ({ researched: key }))]
    : def.visibleWhen);

// A research that needs another research done is hidden again if that one isn't done.
// Reveals are otherwise one-way, but a save made before a { researched } condition was
// added (e.g. Steel Chests needing Iron Chests, 2026-12-30) could show it too early.
const missingPrerequisite = (state, conditions) =>
    conditions.some(c => c.researched && !conditionMet(state, c));

export const checkResearchVisibility = () => (dispatch, getState) => {
    const state = getState();
    for (const [key, def] of Object.entries(RESEARCH_DEFS)) {
        const r = state.unlockables[key];
        const conditions = visibilityOf(def);
        if (!r || r.unlocked || !conditions?.length) continue;
        if (r.isVisible) {
            if (missingPrerequisite(state, conditions)) dispatch(setVisibility({ key, isVisible: false }));
            continue;
        }
        if (conditions.every(c => conditionMet(state, c))) reveal(dispatch, key);
    }
};

// ---------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------
export const canAfford = (state, cost = {}) =>
    Object.entries(cost).every(([item, quantity]) => itemCount(state, item) >= quantity);

export const applyResearch = (key) => (dispatch, getState) => {
    const state = getState();
    const def = RESEARCH_DEFS[key];
    const r = state.unlockables[key];
    if (!def || !r || r.unlocked || !r.isVisible) return false;
    if (def.units) return false;   // pack researches are done by labs (stage 9.3)

    if (!canAfford(state, def.cost)) {
        dispatch(addAlert('Not enough resources to unlock this item.'));
        return false;
    }
    changeAll(dispatch, def.cost, -1);
    dispatch(unlockItem(key));
    for (const effect of def.effects || []) applyEffect(dispatch, effect);
    if (key === EXPANSION_RESEARCH) dispatch(addAlert(EXPANSION_UNLOCKED_ALERT));
    return true;
};

// Repair a tool back to 100, for its cost in src/data/tools.js
export const repairTool = (toolName) => (dispatch, getState) => {
    const cost = TOOL_DEFS[toolName]?.cost;
    if (!cost) return false;
    if (!canAfford(getState(), cost)) {
        dispatch(addAlert(`Not enough resources to repair ${toolName}`));
        return false;
    }
    changeAll(dispatch, cost, -1);
    dispatch(resetDurability({ toolName, value: 100 }));
    return true;
};

// Test/speed mode: +50 of an item (machines arrive idle), as in the old game
export const cheatAdd = (itemName) => (dispatch) => {
    changeInventory(dispatch, itemName, CHEAT_AMOUNT);
};
