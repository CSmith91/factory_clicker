// =====================================================================
// SAVE / LOAD (browser localStorage)
//
// - Only *changing state* is saved. Definitions (src/data) are never saved,
//   so a balance change (a new craft time, say) applies to old saves automatically.
// - Every save carries SAVE_VERSION. When the save format changes, bump the
//   version and add a migration below, so old saves keep loading after an update.
// - Loading merges the save over the fresh starting state. Fields added in a
//   newer build get their default values instead of being missing.
// =====================================================================

import { syncResearchUnlocks } from './features/research/syncUnlocks';
import { ORE_DEFS } from '../data/items';
import { withGuards } from './features/nests/guard';
import { WORM_DEFS } from '../data/enemies';

export const SAVE_KEY = 'factory-clicker-save';
export const SAVE_VERSION = 8;
export const AUTOSAVE_MS = 30000; // decision D13: every 30 s, plus when the tab closes

// Which slices are saved. Not saved: debug and notifications (UI-only).
// The craft queue IS saved (since version 2): its jobs already hold the resources
// they took, so dropping the queue on reload would destroy those resources.
const SAVED_SLICES = ['game', 'ores', 'ingredients', 'unlockables', 'tools', 'storage', 'patches', 'craftQueue', 'modifiers', 'sites', 'drills', 'inserters', 'pumps', 'attachments', 'reserves', 'labResearch', 'guide', 'pollution', 'player', 'health', 'swarms', 'ghosts', 'raid', 'defences'];

// migrations[n] turns a version n-1 save into a version n save.
// They must be pure: take the old saved state, return the new one.
const stripTempCount = (items = {}) => {
    const out = {};
    for (const [name, item] of Object.entries(items)) {
        const { tempCount, ...rest } = item;   // eslint-disable-line no-unused-vars
        out[name] = rest;
    }
    return out;
};
export const migrations = {
    // v2 (Phase 4): `tempCount` is gone. Space reserved by the craft queue is now
    // worked out from the queue (selectIncoming). Version 1 saves never had a queue.
    2: (state) => ({
        ...state,
        ores: stripTempCount(state.ores),
        ingredients: stripTempCount(state.ingredients),
    }),
    // v3 (stage 8.8): the 8-lane bus is retired; Belt Lanes are now attachments.
    // Every belt on a lane goes back to its idle pool, and an item mid-trip is
    // delivered to the inventory, so nothing is lost. Lane clearing is gone (OQ4).
    3: (state) => {
        const { bus, ...rest } = state;
        if (!Array.isArray(bus?.lanes)) return rest;
        const ores = { ...rest.ores };
        const ingredients = { ...rest.ingredients };
        for (const lane of bus.lanes) {
            if (lane.belt) {
                const item = ingredients[lane.belt] || {};
                ingredients[lane.belt] = { ...item, idleCount: (item.idleCount || 0) + 1 };
            }
            const carried = lane.trip?.item;
            if (carried) {
                const group = ORE_DEFS[carried] ? ores : ingredients;
                const item = group[carried] || {};
                group[carried] = { ...item, count: (item.count || 0) + 1 };
            }
        }
        return { ...rest, ores, ingredients };
    },
    // v4 (stage 9.4): the user renamed the 'automation' research to 'automation1'.
    // Its done/visible flags, lab progress, the active choice and any unit in
    // progress on a Lab site move to the new name, so nothing is lost.
    4: (state) => {
        const rename = (key) => (key === 'automation' ? 'automation1' : key);
        const out = { ...state };
        if (state.unlockables?.automation) {
            const { automation, ...others } = state.unlockables;
            out.unlockables = { ...others, automation1: automation };
        }
        if (state.labResearch) {
            const { automation, ...others } = state.labResearch.unitsDone || {};
            out.labResearch = {
                ...state.labResearch,
                active: rename(state.labResearch.active),
                unitsDone: automation === undefined ? others : { ...others, automation1: automation },
            };
        }
        if (Array.isArray(state.sites?.list)) {
            out.sites = {
                ...state.sites,
                list: state.sites.list.map(site => (site.cycle?.research === 'automation'
                    ? { ...site, cycle: { ...site.cycle, research: 'automation1' } }
                    : site)),
            };
        }
        return out;
    },
    // v5 (D53 step 5): a swarm holds a mix of enemy types. Its one `enemy` and `biters: [hp]`
    // become `enemies: [{ type, hp, closeTicks }]`. Step 4's phases ('closing', 'walls',
    // 'inside') become 'engaged', with the swarm's closing time on each enemy, and a wall it
    // was hitting moves to wallTarget. Swarms from before step 4 are engaged and started.
    5: (state) => {
        if (!Array.isArray(state.swarms?.list)) return state;
        const list = state.swarms.list.map(swarm => {
            if (Array.isArray(swarm.enemies)) return swarm;
            const { enemy, biters = [], closeTicks = 0, target = null, ...rest } = swarm;
            const approaching = rest.phase === 'approaching';
            const atWall = target?.type === 'Stone Wall';
            return {
                ...rest,
                enemies: biters.map(hp => ({ type: enemy, hp, closeTicks: approaching ? 0 : closeTicks })),
                phase: approaching ? 'approaching' : 'engaged',
                target: atWall ? null : target,
                wallTarget: atWall ? target : null,
                wallsAhead: rest.wallsAhead ?? (approaching ? null : 0),
            };
        });
        return { ...state, swarms: { ...state.swarms, list } };
    },
    // v6 (D54, 2027-01-02): UK spelling. The item 'Light Armor' is now 'Light Armour' wherever
    // a save names it (the inventory entry, the worn slot, a craft job in the queue), and the
    // player's slot field `armor` is now `armour`.
    6: (state) => {
        const renamed = JSON.parse(JSON.stringify(state).split('"Light Armor"').join('"Light Armour"'));
        if (renamed.player && 'armor' in renamed.player) {
            const { armor, ...player } = renamed.player;
            renamed.player = { ...player, armour: armor };
        }
        return renamed;
    },
    // v7 (D57 step 3, 2027-01-02): each guarded site carries its roll (site.guard: its nests and
    // worms), made when its row is found. Sites found before this are rolled now, once, with
    // the saved evolution, then keep that roll like any other.
    7: (state) => {
        if (!state.sites?.list) return state;
        const list = withGuards(state.sites.list, state.pollution?.evolution || 0);
        return { ...state, sites: { ...state.sites, list } };
    },
    // v8 (D57 step 4, 2027-01-02): the raid fights typed enemies. A raid under way in an older
    // save becomes: its biters → units of Small Biters (all it could spawn then), its nests typed
    // from the site's guard (in order), and the guard's worms, at full health, join the fight.
    8: (state) => {
        const raid = state.raid?.active;
        if (!raid || !Array.isArray(raid.biters)) return state;
        const guard = state.sites?.list?.find(s => s.id === raid.siteId)?.guard;
        const { biters, ...rest } = raid;
        const worms = (guard?.worms || []).map(type => ({ type, hp: WORM_DEFS[type].health }));
        return {
            ...state,
            raid: {
                ...state.raid,
                active: {
                    ...rest,
                    nests: raid.nests.map((n, i) => ({ type: guard?.nests?.[i] || 'Biter Nest', ...n })),
                    units: biters.map(hp => ({ type: 'Small Biter', hp })),
                    worms,
                    wormCount: worms.length,
                },
            },
        };
    },
};

let saveDisabled = false; // set by wipeSave so the close-tab save doesn't immediately re-save

// Pick the saveable parts of the store state.
export const serialize = (state) => {
    const out = {};
    for (const key of SAVED_SLICES) {
        out[key] = state[key];
    }
    // pendingMachineOutput is reserved for machine output (drills, Phase 7) and is not yet driven by the tick.
    // Saving it could leave "phantom" reservations that block storage forever, so it is cleared.
    // Manual mining in progress (patches.mining) IS saved: it lives in state and is advanced by the tick,
    // so a reload mid-mine simply resumes the mine.
    out.patches = { ...state.patches, pendingMachineOutput: {} };
    return out;
};

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Recursively lay the saved values over the starting values.
// Saved values win. Keys only in the starting state keep their defaults (new fields).
// Keys only in the save are kept (e.g. dynamic maps like patches.banks).
export const mergeSaved = (initial, saved) => {
    if (saved === undefined) return initial;
    if (!isPlainObject(initial) || !isPlainObject(saved)) return saved;
    const out = { ...initial };
    for (const key of Object.keys(saved)) {
        out[key] = key in initial ? mergeSaved(initial[key], saved[key]) : saved[key];
    }
    return out;
};

// Returns a preloadedState for configureStore, or undefined to start a new game.
export const loadSave = (initialState, storage = window.localStorage) => {
    let raw;
    try {
        raw = storage.getItem(SAVE_KEY);
    } catch (e) {
        return undefined; // storage blocked (private mode etc.): just start fresh
    }
    if (!raw) return undefined;

    let parsed;
    try {
        parsed = JSON.parse(raw);
    } catch (e) {
        console.warn('Save data is corrupt; starting a new game. (The old save is left in place until the next autosave.)');
        return undefined;
    }

    let { saveVersion, state } = parsed || {};
    if (typeof saveVersion !== 'number' || !isPlainObject(state)) {
        console.warn('Save data is unrecognised; starting a new game.');
        return undefined;
    }
    if (saveVersion > SAVE_VERSION) {
        console.warn(`Save is from a newer version (${saveVersion} > ${SAVE_VERSION}); starting a new game.`);
        return undefined;
    }
    for (let v = saveVersion + 1; v <= SAVE_VERSION; v++) {
        if (!migrations[v]) {
            console.warn(`No migration to save version ${v}; starting a new game.`);
            return undefined;
        }
        state = migrations[v](state);
    }

    // Re-apply finished research's unlocks, so unlocks added in an update reach old saves.
    return syncResearchUnlocks(mergeSaved(initialState, state));
};

export const saveGame = (store, storage = window.localStorage) => {
    if (saveDisabled) return;
    try {
        storage.setItem(SAVE_KEY, JSON.stringify({
            saveVersion: SAVE_VERSION,
            savedAt: Date.now(), // when it was saved (not used to simulate time away: no offline progress, D34)
            state: serialize(store.getState()),
        }));
    } catch (e) {
        console.warn('Could not save the game:', e);
    }
};

// Autosave every AUTOSAVE_MS and when the page is closed or refreshed.
// 'pagehide' is the reliable "leaving" event on mobile; 'beforeunload' covers older desktop browsers.
export const startAutosave = (store) => {
    const save = () => saveGame(store);
    const interval = setInterval(save, AUTOSAVE_MS);
    window.addEventListener('pagehide', save);
    window.addEventListener('beforeunload', save);
    return () => {
        clearInterval(interval);
        window.removeEventListener('pagehide', save);
        window.removeEventListener('beforeunload', save);
    };
};

// Debug "Wipe save": delete the save and reload into a fresh game.
// (storage and reload can be swapped out in tests.)
export const wipeSave = (storage = window.localStorage, reload = () => window.location.reload()) => {
    saveDisabled = true;
    storage.removeItem(SAVE_KEY);
    reload();
};
