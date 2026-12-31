// =====================================================================
// HEALTH HELPERS (stage 11.6a, D48)
//
// Targetable entities: every machine with maxHealth in items.js (furnaces, drills, inserters,
// assemblers, labs, boilers, steam engines, offshore pumps), and the defences (Gun Turrets and
// Stone Walls, D53). Pole, Pipe and Belt Lanes have none.
//
// "Healthy ones come off first" needs no special code: the damaged list stays as it is when a
// unit is removed, as long as enough units are left to hold it. Only when fewer units remain
// than are damaged does reconcileHealth drop an entry (the least damaged), because the unit
// that came off was a damaged one. It goes back to the inventory whole: items in the
// inventory never carry damage.
// =====================================================================

import { setDamaged } from './healthSlice';
import { INGREDIENT_DEFS } from '../../../data/items';

export const unitKey = (loc, type) => `${loc}|${type}`;
export const maxHealthOf = (type) => INGREDIENT_DEFS[type]?.maxHealth || 0;
export const isTargetable = (type) => maxHealthOf(type) > 0;

// How many of each targetable type are placed where: { 'site:1|Stone Furnace': 3, ... }
export const placedUnits = (state) => {
    const out = {};
    const add = (loc, type, n) => {
        if (n > 0 && isTargetable(type)) out[unitKey(loc, type)] = (out[unitKey(loc, type)] || 0) + n;
    };
    for (const site of state.sites.list) {
        if (site.status !== 'active') continue;
        add(`site:${site.id}`, site.machineType, site.machines || 0);
        add(`site:${site.id}`, 'Steam Engine', site.engines || 0);   // power sites: engines beside the boilers
    }
    for (const [ore, groups] of Object.entries(state.drills || {})) {
        for (const [type, g] of Object.entries(groups)) add(`patch:${ore}`, type, g.machines || 0);
    }
    for (const [loc, groups] of Object.entries(state.inserters || {})) {
        for (const [type, g] of Object.entries(groups)) add(loc, type, g.count || 0);
    }
    for (const [fluid, groups] of Object.entries(state.pumps || {})) {
        for (const [type, n] of Object.entries(groups)) add(`patch:${fluid}`, type, n || 0);
    }
    for (const [loc, d] of Object.entries(state.defences?.byLoc || {})) {   // D53
        add(loc, 'Gun Turret', d.turrets || 0);
        add(loc, 'Stone Wall', d.walls || 0);
    }
    return out;
};

// The damaged units of one type at one location, lowest health first, never more than are placed.
export const damagedAt = (state, loc, type, placed) => {
    const list = state.health?.damaged[unitKey(loc, type)] || [];
    return list.slice(0, placed);
};

// Drop damaged entries for units that are no longer there (the least damaged go first).
// Runs every tick (step 8); cheap, because only damaged units are listed.
export const reconcileHealth = () => (dispatch, getState) => {
    const state = getState();
    const { damaged } = state.health;
    const keys = Object.keys(damaged);
    if (keys.length === 0) return;
    const placed = placedUnits(state);
    for (const key of keys) {
        const n = placed[key] || 0;
        if (damaged[key].length > n) dispatch(setDamaged({ key, hps: damaged[key].slice(0, n) }));
    }
};
