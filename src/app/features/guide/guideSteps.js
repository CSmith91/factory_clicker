// =====================================================================
// THE BEGINNER'S GUIDE: what should a new player do next? (D39)
//
// A pure function of the game state, from the first tree to the Gears research.
// There is no "step 4 of 9" counter: each tick asks "what is missing?" and the
// first missing thing is the step. So it can't get stuck or out of order, and an
// older save joins at the right place.
// Every amount comes from the data files, so the text can't disagree with the game.
//
// A step: {
//   id:      for tests
//   text:    what to do, in one or two sentences
//   targets: ids of the controls to outline (see useGuideMark in Components/Guide.jsx)
//   goal:    the research it leads to, shown as its real card; null if there is none yet
// }
// =====================================================================
import { RESEARCH_DEFS } from '../../../data/research';
import { INGREDIENT_DEFS } from '../../../data/items';
import { itemCount } from '../../inventory';
import { defOf, fuelToBurn } from '../machines/common';
import { canAfford } from '../research/researchThunks';
import { recipeInput } from '../sites/sitesThunks';
import { itemsForSlot } from '../player/playerThunks';

const FURNACE = 'Stone Furnace';
const LAST_RESEARCH = 'craft1';   // Gears: "The tutorial is ending"

const done = (state, key) => Boolean(state.unlockables[key]?.unlocked);

// How to get `need` of a raw resource into the inventory, or null if it is already there.
const gather = (state, item, need) => {
    const have = itemCount(state, item);
    if (have >= need) return null;
    const progress = `(${have} / ${need})`;

    // Wood comes from trees until every site is cleared (D6, D7)
    const trees = item === 'Wood' && state.sites.list.find(s => s.status === 'blocked');
    if (trees) {
        return {
            id: 'clear-trees',
            text: `You need Wood ${progress}. Clear trees at Site ${trees.id} to get it.`,
            targets: [`site:${trees.id}:clear`],
        };
    }
    const banked = state.patches.banks[item] || 0;
    if (have + banked >= need) {
        return {
            id: 'bank-ore',
            text: `You've collected enough ${item}. Click the ${item} box beside the button to move it into your inventory.`,
            targets: [`bank:${item}`],
        };
    }
    const button = item === 'Wood' ? 'Find Wood' : `Get ${item}`;
    return {
        id: 'mine-ore',
        text: `You need ${need} ${item}. Click "${button}" to collect it (${have + banked} / ${need}).`,
        targets: [`mine:${item}`],
    };
};

// Collect a research's cost, then research it.
const researchStep = (state, key) => {
    const { cost, title } = RESEARCH_DEFS[key];
    for (const [item, need] of Object.entries(cost)) {
        const step = gather(state, item, need);
        if (step) return step;
    }
    return { id: `research-${key}`, text: `You have enough to research ${title}. Click it here.`, targets: [] };
};

// Own a Stone Furnace. Nothing in the Research list covers this step.
const craftFurnaceStep = (state) => {
    if (state.craftQueue.jobs.some(job => job.product === FURNACE)) {
        return { id: 'crafting', text: `Your ${FURNACE} is being crafted.`, targets: [] };
    }
    for (const [item, need] of Object.entries(INGREDIENT_DEFS[FURNACE].cost)) {
        const step = gather(state, item, need);
        if (step) return { ...step, text: `Next, craft a ${FURNACE}. ${step.text}` };
    }
    return {
        id: 'craft-furnace',
        text: `You can now craft a ${FURNACE}. Click it in the Craft menu, under the Production tab.`,
        targets: [`craft:${FURNACE}`],
    };
};

// Make what `key` costs (`product`) at a furnace site, then research it.
const smeltStep = (state, key) => {
    const [product, need] = Object.entries(RESEARCH_DEFS[key].cost)[0];
    if (canAfford(state, RESEARCH_DEFS[key].cost)) return researchStep(state, key);

    const sites = state.sites.list;
    const furnaces = sites.filter(s => s.purpose === 'furnace');
    const site = furnaces.find(s => s.machines > 0) || furnaces[0];
    if (!site) {
        const empty = sites.find(s => s.status === 'empty');
        if (empty) {
            return {
                id: 'choose-function',
                text: `Give your furnace a home. At Site ${empty.id}, click "Select function", then Furnace, then ${FURNACE}.`,
                targets: [`site:${empty.id}:function`],
            };
        }
        const blocked = sites.find(s => s.status === 'blocked');
        return blocked ? {
            id: 'clear-trees',
            text: `Clear the trees at Site ${blocked.id} to make room for your furnace.`,
            targets: [`site:${blocked.id}:clear`],
        } : null;
    }

    const at = `site:${site.id}`;
    if (site.machines < 1) {
        return {
            id: 'place-furnace',
            text: `Place your furnace: click + under the furnace at Site ${site.id}.`,
            targets: [`${at}:plus`],
        };
    }

    if (site.recipeId !== product) {
        // The recipe is locked while the old one is loaded or smelting (D18)
        if (site.cycle) {
            return { id: 'wait', text: `Site ${site.id} is finishing its last ${site.recipeId}. Then you can switch its recipe to ${product}.`, targets: [] };
        }
        if (site.input > 0) {
            const old = recipeInput(site.recipeId).name;
            return {
                id: 'empty-site',
                text: `Site ${site.id} still holds ${old}. Click − to take the furnace off (the ${old} comes back to you), then + to put it back.`,
                targets: [`${at}:minus`],
            };
        }
        return {
            id: 'choose-recipe',
            text: `Tell Site ${site.id} what to make: click ${product} under Recipe.`,
            targets: [`${at}:recipe:${product}`],
        };
    }

    const have = itemCount(state, product);
    const waiting = site.output[product] || 0;
    if (have + waiting >= need) {
        return {
            id: 'bank-output',
            text: `Your ${product} is ready. Click the ${product} box at the bottom of Site ${site.id} to move it into your inventory.`,
            targets: [`${at}:bank:${product}`],
        };
    }

    // Smelts still to start, after what is made and the one in progress (already paid for)
    const toStart = need - have - waiting - (site.cycle ? 1 : 0);
    const input = recipeInput(product);
    const inputNeeded = toStart * input.amount;
    if (site.input < inputNeeded) {
        const rule = `Each ${product} takes ${input.amount} ${input.name}, and you need ${need} ${product}.`;
        if (itemCount(state, input.name) < 1) {
            const step = gather(state, input.name, inputNeeded - site.input);
            return { ...step, text: `${rule} ${step.text}` };
        }
        return {
            id: 'load-input',
            text: `${rule} Click + beside ${input.name} at Site ${site.id} (${site.input} / ${inputNeeded} loaded).`,
            targets: [`${at}:add:${input.name}`],
        };
    }

    const smeltsFuelled = Object.entries(site.fuel).reduce((sum, [fuel, n]) => sum + n * defOf(fuel).fuelValue, 0);
    if (toStart > 0 && smeltsFuelled < toStart) {
        const fuel = fuelToBurn(site.fuel) || 'Wood';
        const rule = `The furnace needs fuel. One ${fuel} smelts ${defOf(fuel).fuelValue} items.`;
        const step = gather(state, fuel, 1);
        if (step) return { ...step, text: `${rule} ${step.text}` };
        return {
            id: 'load-fuel',
            text: `${rule} Click + beside ${fuel} at Site ${site.id}.`,
            targets: [`${at}:add:${fuel}`],
        };
    }
    return { id: 'wait', text: `Site ${site.id} is smelting. Your ${product} will appear in the box at the bottom of the site.`, targets: [] };
};

// ---------------------------------------------------------------------
// THE COMBAT LESSON (2026-12-30, user's design): the first attack, which can only come
// once the player owns a Pistol (attacks.js). It runs while a swarm is attacking and stops
// for good once that swarm is gone, or with its own "Hide guide". It shows even if the
// beginner's guide was hidden: it is a new lesson. Same rule as above: the first missing
// thing is the step.
// ---------------------------------------------------------------------
const MAGAZINE = 'Firearm Magazine';
const costText = (item) => Object.entries(INGREDIENT_DEFS[item].cost).map(([name, n]) => `${n} ${name}`).join(', ');
const queued = (state, item) => state.craftQueue.jobs.some(job => job.product === item);

export const combatStep = (state) => {
    // Only a swarm that has started attacking (D53: an approaching one is a badge only)
    const swarm = state.swarms?.list?.find(s => s.started !== false);
    if (!swarm || state.guide.combatDone) return null;
    const { weapon, ammo } = state.player;
    if (!weapon) {
        const idle = itemsForSlot('weapon').find(name => (state.ingredients[name]?.idleCount || 0) > 0);
        if (idle) {
            return {
                id: 'equip-weapon',
                text: `Biters are attacking ${swarm.where}! Equip your ${idle}: click + beside it under Weapon, in Weapons, Tools & Repairs.`,
                targets: [`kit:equip:${idle}`],
            };
        }
        if (queued(state, 'Pistol')) return { id: 'crafting', text: 'Your Pistol is being crafted.', targets: [] };
        return {
            id: 'craft-weapon',
            text: `Biters are attacking ${swarm.where}, and you have no weapon. Craft a Pistol (${costText('Pistol')}) in the Craft menu, under the Military tab.`,
            targets: ['craft:Pistol'],
        };
    }
    if (ammo.count < 1 && ammo.rounds < 1) {
        if (itemCount(state, MAGAZINE) > 0) {
            return {
                id: 'load-ammo',
                text: `Your ${weapon} needs ammo. Click + beside ${MAGAZINE} under Ammo to load it. Each magazine holds ${INGREDIENT_DEFS[MAGAZINE].magazineSize} rounds.`,
                targets: [`kit:load:${MAGAZINE}`],
            };
        }
        if (queued(state, MAGAZINE)) return { id: 'crafting', text: `Your ${MAGAZINE} is being crafted.`, targets: [] };
        return {
            id: 'craft-ammo',
            text: `Your ${weapon} needs ammo. Craft a ${MAGAZINE} (${costText(MAGAZINE)}) in the Craft menu, under the Military tab.`,
            targets: [`craft:${MAGAZINE}`],
        };
    }
    if (!state.swarms.panelOpen) {
        return { id: 'open-swarms', text: 'You are armed. Press Attack to see the swarms.', targets: ['swarm:open'] };
    }
    return {
        id: 'fight-back',
        text: `Press Fight back to shoot. Each round hits the weakest biter. Keep firing until the swarm at ${swarm.where} is gone.`,
        targets: [`swarm:fight:${swarm.id}`],
    };
};

// The current step, or null when the guide is hidden or finished.
export const guideStep = (state) => {
    const combat = combatStep(state);
    if (combat) return { ...combat, goal: null, combat: true };
    if (state.guide.hidden || done(state, LAST_RESEARCH)) return null;

    let goal, step;
    if (!done(state, 'furnace1')) {
        goal = 'furnace1';
        step = researchStep(state, goal);
    } else if (!done(state, 'hammer1')) {
        goal = 'hammer1';
        step = researchStep(state, goal);
    } else if (!done(state, 'smelt1')) {
        goal = 'smelt1';
        step = itemCount(state, FURNACE) < 1 ? craftFurnaceStep(state) : smeltStep(state, goal);
    } else {
        goal = LAST_RESEARCH;
        step = smeltStep(state, goal);
    }
    // Only a research the player can already see is shown as the goal
    return step && { ...step, goal: state.unlockables[goal].isVisible ? goal : null };
};

// The opening spotlight: a brand-new game, before the first tree is touched.
export const showSpotlight = (state, siteId) =>
    siteId === 1 && !state.guide.hidden && !state.guide.spotlightSeen &&
    !state.sites.clearing && state.ores.Wood.harvested === 0 &&
    state.sites.list.find(s => s.id === siteId)?.status === 'blocked';
