// =====================================================================
// CRAFT PLANNER (replaces checkCraft / smartBuild / bulkCheck in OldApp.js)
//
// A pure function: give it a snapshot of the inventory and it says what a
// craft would take, what it would make and in what order. It changes nothing.
// The thunks in craftingThunks.js decide what to do with the plan.
//
// "Smart crafting", as in the old game and Factorio:
// - items already in the inventory are used first (idle machines only, for machines);
// - anything missing that can be hand-crafted is crafted first, recursively;
// - recipe multipliers are respected (1 Wire craft makes 2 Wire). Extra made
//   along the way is "surplus": it is used by later units of the same batch,
//   and whatever is left is handed to the player when the job finishes.
// - a missing item that can't be hand-crafted (ores, plates, Plastic...) fails the unit.
//
// The static definitions (INGREDIENT_DEFS) are only ever read, never written.
// (The old code once mutated a recipe's cost by accident: commit a30ffa7.)
// =====================================================================

import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';
import { TOOL_DEFS } from '../../../data/tools';
import { getStorageLimit } from '../../selectors';

const add = (map, name, amount) => { map[name] = (map[name] || 0) + amount; };
const clone = (o) => JSON.parse(JSON.stringify(o));
const sum = (map) => Object.values(map).reduce((a, b) => a + b, 0);

export const multiplierOf = (name) => INGREDIENT_DEFS[name]?.multiplier || 1;

// How many of an item the planner may use from the inventory.
// Machines placed on a site/patch are in use, so only idle ones count.
export const usableCount = (state, name) => {
    if (ORE_DEFS[name]) return state.ores[name]?.count || 0;
    const ing = state.ingredients[name];
    if (!ing) return 0;
    return (INGREDIENT_DEFS[name]?.isMachine || INGREDIENT_DEFS[name]?.isBelt) ? (ing.idleCount || 0) : ing.count;
};

// Plan ONE unit of `product` on top of the running batch plan `p` (mutated).
// Returns false if it can't be done; the caller then throws `p` away.
const planUnit = (product, p, state) => {
    // Get `amount` of `name` for a recipe: surplus from this batch first, then the inventory, then craft it.
    const need = (name, amount) => {
        let remaining = amount;

        const fromSurplus = Math.min(p.surplus[name] || 0, remaining);
        if (fromSurplus > 0) {
            p.surplus[name] -= fromSurplus;
            if (p.surplus[name] === 0) delete p.surplus[name];
            remaining -= fromSurplus;
        }

        const left = usableCount(state, name) - (p.consumed[name] || 0);
        const fromInventory = Math.min(Math.max(left, 0), remaining);
        if (fromInventory > 0) {
            add(p.consumed, name, fromInventory);
            remaining -= fromInventory;
        }

        if (remaining === 0) return true;

        const def = INGREDIENT_DEFS[name];
        if (ORE_DEFS[name] || !def || !def.isCraftable) return false;   // can't be hand-crafted

        const mult = multiplierOf(name);
        const crafts = Math.ceil(remaining / mult);
        for (const [costName, costAmount] of Object.entries(def.cost)) {
            if (!need(costName, costAmount * crafts)) return false;
        }
        craft(name, crafts);
        const extra = crafts * mult - remaining;
        if (extra > 0) add(p.surplus, name, extra);
        return true;
    };

    // Record crafts. An item's group is placed after the groups it depends on,
    // because `need` records children before their parent.
    const craft = (name, crafts) => {
        add(p.crafts, name, crafts);
        if (!p.order.includes(name)) p.order.push(name);
    };

    for (const [costName, costAmount] of Object.entries(INGREDIENT_DEFS[product].cost)) {
        if (!need(costName, costAmount)) return false;
    }
    return true;
};

// Plan up to `maxUnits` of `product` as one batch.
//   alreadyIncoming: how many of the product are already on their way (queued jobs), for the storage check.
// Returns:
//   { units: 0, reason }   when not even one unit can be made. reason: 'storage' | 'broken' | 'resources' | 'hammer'
//   { units, steps, consumed, surplus, hammerCost, prefix }   otherwise.
//     steps:  [{ item, crafts }] grouped, intermediates first, the product last
//     prefix: prefix[i] = { consumed, surplus, hammerCost } for the first i+1 units
//             (so a part-finished batch can be refunded exactly, see cancelCraft)
//
// The checks run in the old game's order: storage full, hammer broken,
// not enough resources, hammer would break.
export const planCraft = (state, product, maxUnits = 1, alreadyIncoming = 0) => {
    const def = INGREDIENT_DEFS[product];
    if (!def || !def.isCraftable) return { units: 0, reason: 'resources' };

    const mult = multiplierOf(product);
    const limit = getStorageLimit(state.storage, product);
    const hammer = state.tools.Hammer;
    const corrodeRate = TOOL_DEFS.Hammer.corrodeRate;

    let p = { consumed: {}, surplus: {}, crafts: {}, order: [] };
    const prefix = [];
    let reason = null;

    for (let u = 0; u < maxUnits; u++) {
        // Storage: the old check was "count + on its way >= cap". Units already in this batch count as on their way.
        if (state.ingredients[product].count + alreadyIncoming + u * mult >= limit) { reason = 'storage'; break; }
        if (!hammer || hammer.durability <= 0) { reason = 'broken'; break; }

        const trial = clone(p);
        if (!planUnit(product, trial, state)) { reason = 'resources'; break; }
        trial.crafts[product] = (trial.crafts[product] || 0) + 1;    // the unit's own final craft
        if (!trial.order.includes(product)) trial.order.push(product);

        // Hammer: every craft operation (intermediates + finals) wears it by corrodeRate.
        // Decision D16: a craft (single or batch) may wear the hammer down to exactly 0, never below.
        // (The old game refused a single craft that would reach 0.) At 0 it is broken until repaired.
        const hammerCost = corrodeRate * sum(trial.crafts);
        if (hammer.durability - hammerCost < 0) { reason = 'hammer'; break; }

        p = trial;
        prefix.push({ consumed: clone(p.consumed), surplus: clone(p.surplus), hammerCost });
    }

    if (prefix.length === 0) return { units: 0, reason };

    // The final product always goes last, after every intermediate.
    const order = [...p.order.filter(n => n !== product), product];
    const last = prefix[prefix.length - 1];
    return {
        units: prefix.length,
        steps: order.map(item => ({ item, crafts: p.crafts[item] })),
        consumed: last.consumed,
        surplus: last.surplus,
        hammerCost: last.hammerCost,
        prefix,
    };
};
