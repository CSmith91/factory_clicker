// Sites (Phase 6): tree-clearing, Find Wood, furnace sites and machineStep.
// Rules: D6, D7, D8, D17 and D18 in docs/CLAUDE_JOURNAL.md.
import { makeStore, rootReducer } from '../../store';
import { simulateTick, simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { makeSite1Store } from '../../../testUtils';
import { startMining } from '../patches/patchesThunks';
import { unlock } from '../ingredients/ingredientsSlice';
import { multiplyMineTime } from '../modifiers/modifiersSlice';
import { decrementDurability } from '../tools/toolsSlice';
import { treesForSite, BASE_MACHINES_PER_SITE } from '../../../data/sites';
import {
  clearTrees, chooseMachineType, chooseRecipe, repurposeSite,
  addMachineToSite, removeMachineFromSite, loadSite, bankSiteOutput, siteStatus,
} from './sitesThunks';

const site = (store, id) => store.getState().sites.list.find(s => s.id === id);
const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;

// Click "Clear trees" on a site and let the click finish.
const clearOnce = (store, id) => {
  store.dispatch(clearTrees(id));
  store.dispatch(simulateTicks(store.getState().sites.clearing?.ticksNeeded ?? 0));
};

// A store whose sites are all cleared, without 241 clicks.
const clearedStore = () => {
  const initial = rootReducer(undefined, { type: '@@test/init' });   // frozen by Immer, so copy it
  const sites = { ...initial.sites, list: initial.sites.list.map(s => ({ ...s, status: 'empty' })) };
  return makeStore({ ...initial, sites });
};

// Site 1 set up as an Iron Plate furnace site with n Stone Furnaces placed.
const furnaceSite = (n = 1, recipe = 'Iron Plate') => {
  const store = makeSite1Store();
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(unlock({ itemName: recipe }));
  give(store, { 'Stone Furnace': n });
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, recipe));
  for (let i = 0; i < n; i++) store.dispatch(addMachineToSite(1));
  return store;
};
const load = (store, item, times) => {
  for (let i = 0; i < times; i++) store.dispatch(loadSite(1, item));
};

describe('starting layout and tree-clearing (D6, D18)', () => {
  test('one row of three sites, all blocked by trees', () => {
    const store = makeStore();
    expect(store.getState().sites.list.map(s => s.status)).toEqual(['blocked', 'blocked', 'blocked']);
  });

  test('site 1 has 5 trees; clearing them opens it', () => {
    const store = makeStore();
    expect(treesForSite(1)).toBe(5);
    for (let i = 0; i < 5; i++) clearOnce(store, 1);
    expect(site(store, 1).status).toBe('empty');
    expect(store.getState().ores.Wood.count).toBe(5);
  });

  test('trees per site follow 100 + (n² − 1) + 10n − 10: site 2 = 113, site 3 = 128', () => {
    expect(treesForSite(2)).toBe(113);
    expect(treesForSite(3)).toBe(128);
  });

  test('a click takes the Get Wood time, wears the Axe, and puts Wood straight into the inventory', () => {
    const store = makeStore();
    clearOnce(store, 2);
    const s = store.getState();
    expect(s.ores.Wood.count).toBe(1);
    expect(s.ores.Wood.harvested).toBe(1);                  // D17: counts for axe2 / storage1 / copper1
    expect(s.patches.banks.Wood).toBeUndefined();           // not into a bank
    expect(s.tools.Axe.durability).toBe(99.5);
    expect(site(store, 2).clearProgress).toBe(1);
  });

  test('only one click at a time, across all sites', () => {
    const store = makeStore();
    store.dispatch(clearTrees(2));
    store.dispatch(clearTrees(3));
    expect(store.getState().sites.clearing.siteId).toBe(2);
  });

  test('113 clicks clear site 2; site 3 stays blocked', () => {
    const store = makeStore();
    store.dispatch(decrementDurability({ toolName: 'Axe', amount: -1000 }));   // a sturdy test Axe
    for (let i = 0; i < 113; i++) {
      clearOnce(store, 2);
      changeInventory(store.dispatch, 'Wood', -1);   // keep Wood storage from filling
    }
    expect(site(store, 2).status).toBe('empty');
    expect(site(store, 3).status).toBe('blocked');
  });

  test('a broken Axe stops clearing; clicks already made are kept (Q6.2)', () => {
    const store = makeStore();
    clearOnce(store, 2);
    store.dispatch(decrementDurability({ toolName: 'Axe', amount: 1000 }));
    store.dispatch(clearTrees(2));
    expect(store.getState().sites.clearing).toBeNull();
    expect(lastAlert(store)).toBe('Your Axe is broken. You cannot clear trees.');
    expect(site(store, 2).clearProgress).toBe(1);
  });

  test('full Wood storage stops clearing (D6)', () => {
    const store = makeStore();
    give(store, { Wood: 30 });   // Ores storage starts at 30
    store.dispatch(clearTrees(2));
    expect(store.getState().sites.clearing).toBeNull();
    expect(lastAlert(store)).toMatch(/Wood storage is full/);
  });

  test('axe2 speeds clearing up like Get Wood (0.25 s = 5 ticks)', () => {
    const store = makeStore();
    store.dispatch(multiplyMineTime({ Wood: 0.5 }));
    store.dispatch(clearTrees(2));
    expect(store.getState().sites.clearing.ticksNeeded).toBe(5);
  });
});

describe('Find Wood (D7)', () => {
  test('the Wood patch cannot be mined while any site is blocked', () => {
    const store = makeStore();
    store.dispatch(startMining('Wood'));
    expect(store.getState().patches.mining.Wood).toBeUndefined();
  });

  test('once every site is clear, Find Wood takes twice the Get Wood time', () => {
    const store = clearedStore();
    store.dispatch(startMining('Wood'));
    expect(store.getState().patches.mining.Wood.ticksNeeded).toBe(20);   // 2 × 0.5 s
  });

  test('with axe2, Find Wood takes 0.5 s', () => {
    const store = clearedStore();
    store.dispatch(multiplyMineTime({ Wood: 0.5 }));
    store.dispatch(startMining('Wood'));
    expect(store.getState().patches.mining.Wood.ticksNeeded).toBe(10);
  });
});

describe('choosing a machine type and recipe', () => {
  test('only unlocked furnace types can be chosen', () => {
    const store = makeSite1Store();
    store.dispatch(chooseMachineType(1, 'Stone Furnace'));
    expect(site(store, 1).status).toBe('empty');
    store.dispatch(unlock({ itemName: 'Stone Furnace' }));
    store.dispatch(chooseMachineType(1, 'Stone Furnace'));
    expect(site(store, 1)).toMatchObject({ status: 'active', purpose: 'furnace', machineType: 'Stone Furnace' });
  });

  test('a blocked site cannot be given a purpose', () => {
    const store = makeStore();
    store.dispatch(unlock({ itemName: 'Stone Furnace' }));
    store.dispatch(chooseMachineType(2, 'Stone Furnace'));
    expect(site(store, 2).status).toBe('blocked');
  });

  test('only recipes whose output is unlocked are allowed', () => {
    const store = furnaceSite(1, 'Iron Plate');
    store.dispatch(chooseRecipe(1, 'Copper Plate'));   // still locked
    expect(site(store, 1).recipeId).toBe('Iron Plate');
  });

  test('the recipe cannot change while input is loaded', () => {
    const store = furnaceSite(1, 'Iron Plate');
    store.dispatch(unlock({ itemName: 'Brick' }));
    give(store, { 'Iron Ore': 1 });
    load(store, 'Iron Ore', 1);
    store.dispatch(chooseRecipe(1, 'Brick'));
    expect(site(store, 1).recipeId).toBe('Iron Plate');
    expect(lastAlert(store)).toBe('Empty this site\'s input before changing its recipe.');
  });
});

describe('placing and removing machines', () => {
  test('machines move between the idle pool and the site', () => {
    const store = furnaceSite(2);
    expect(site(store, 1).machines).toBe(2);
    expect(store.getState().ingredients['Stone Furnace']).toMatchObject({ count: 2, idleCount: 0 });
    store.dispatch(addMachineToSite(1));
    expect(lastAlert(store)).toBe('No idle Stone Furnaces');
    store.dispatch(removeMachineFromSite(1));
    expect(store.getState().ingredients['Stone Furnace'].idleCount).toBe(1);
  });

  test(`a site holds at most ${BASE_MACHINES_PER_SITE} machines (D18)`, () => {
    const store = furnaceSite(BASE_MACHINES_PER_SITE);
    give(store, { 'Stone Furnace': 1 });
    store.dispatch(addMachineToSite(1));
    expect(site(store, 1).machines).toBe(10);
    expect(lastAlert(store)).toBe('This site is full (10 machines).');
  });

  test('removing a machine refunds input and fuel above the new limit (D18)', () => {
    const store = furnaceSite(2);
    give(store, { 'Iron Ore': 20, Wood: 15 });
    load(store, 'Iron Ore', 20);
    load(store, 'Wood', 15);
    store.dispatch(removeMachineFromSite(1));   // limit 20 → 10
    expect(site(store, 1)).toMatchObject({ input: 10, fuel: { Wood: 10 } });
    expect(store.getState().ores['Iron Ore'].count).toBe(10);
    expect(store.getState().ores.Wood.count).toBe(5);
  });

  test('removing a machine mid-smelt loses that smelt; the rest restart (D18)', () => {
    const store = furnaceSite(2);
    give(store, { 'Iron Ore': 3, Wood: 1 });
    load(store, 'Iron Ore', 3);
    load(store, 'Wood', 1);
    store.dispatch(simulateTick());                       // a smelt starts: 1 ore and 0.5 Wood taken
    expect(site(store, 1)).toMatchObject({ input: 2, fuel: { Wood: 0.5 } });
    store.dispatch(simulateTicks(10));
    store.dispatch(removeMachineFromSite(1));
    expect(site(store, 1).cycle).toBeNull();
    store.dispatch(simulateTick());                       // the remaining furnace starts again
    expect(site(store, 1)).toMatchObject({ input: 1, fuel: { Wood: 0 } });
    expect(site(store, 1).cycle).toEqual({ work: 0 });
  });

  test('removing the last machine refunds whole fuel items only (D18)', () => {
    const store = furnaceSite(1);
    give(store, { 'Iron Ore': 1, Wood: 4 });
    load(store, 'Iron Ore', 1);
    load(store, 'Wood', 4);
    store.dispatch(simulateTick());                       // burns 0.5 Wood → 3.5 left
    store.dispatch(removeMachineFromSite(1));
    expect(site(store, 1)).toMatchObject({ machines: 0, input: 0, fuel: { Wood: 0 } });
    expect(store.getState().ores.Wood.count).toBe(3);     // the 0.5 is lost, never rounded up
    expect(store.getState().ores['Iron Ore'].count).toBe(0);   // the smelting ore is lost (Q6.3)
  });
});

describe('loading the site (the old addItem)', () => {
  test('holds 10 per machine of input and of each fuel', () => {
    const store = furnaceSite(1);
    give(store, { 'Iron Ore': 12 });
    load(store, 'Iron Ore', 12);
    expect(site(store, 1).input).toBe(10);
    expect(store.getState().ores['Iron Ore'].count).toBe(2);
    expect(lastAlert(store)).toBe('Cannot add more Iron Ore, limit reached.');
  });

  test('needs the item in the inventory', () => {
    const store = furnaceSite(1);
    store.dispatch(loadSite(1, 'Wood'));
    expect(lastAlert(store)).toBe('Not enough Wood');
  });
});

describe('machineStep: smelting (timing and fuel copied from the old MachineOnSite)', () => {
  test('one Stone Furnace makes an Iron Plate in 3.2 s (64 ticks), burning 0.5 Wood', () => {
    const store = furnaceSite(1);
    give(store, { 'Iron Ore': 1, Wood: 1 });
    load(store, 'Iron Ore', 1);
    load(store, 'Wood', 1);
    store.dispatch(simulateTicks(64));
    expect(site(store, 1).output['Iron Plate'] || 0).toBe(0);
    store.dispatch(simulateTick());                       // started on tick 1, so it pays out on tick 65
    expect(site(store, 1)).toMatchObject({ input: 0, fuel: { Wood: 0.5 }, output: { 'Iron Plate': 1 } });
  });

  test('two furnaces smelt twice as fast; Coal burns 0.25 per smelt', () => {
    const store = furnaceSite(2);
    give(store, { 'Iron Ore': 2, Coal: 1 });
    load(store, 'Iron Ore', 2);
    load(store, 'Coal', 1);
    store.dispatch(simulateTicks(1 + 32 + 32));
    expect(site(store, 1)).toMatchObject({ input: 0, fuel: { Coal: 0.5 }, output: { 'Iron Plate': 2 } });
  });

  test('Brick takes 2 Stone per smelt', () => {
    const store = furnaceSite(1, 'Brick');
    give(store, { Stone: 3, Wood: 1 });
    load(store, 'Stone', 3);
    load(store, 'Wood', 1);
    store.dispatch(simulateTicks(65));
    expect(site(store, 1)).toMatchObject({ input: 1, output: { Brick: 1 } });
  });

  test('no fuel, no smelting', () => {
    const store = furnaceSite(1);
    give(store, { 'Iron Ore': 1 });
    load(store, 'Iron Ore', 1);
    store.dispatch(simulateTicks(100));
    expect(site(store, 1).cycle).toBeNull();
    expect(site(store, 1).input).toBe(1);
  });

  test('a full output bank stops the furnace', () => {
    const store = furnaceSite(1);
    give(store, { 'Iron Ore': 1, Wood: 1 });
    load(store, 'Iron Ore', 1);
    load(store, 'Wood', 1);
    const state = JSON.parse(JSON.stringify(store.getState()));
    state.sites.list[0].output['Iron Plate'] = 50;       // Ingredients storage starts at 50
    const full = makeStore(state);
    full.dispatch(simulateTicks(100));
    expect(site(full, 1)).toMatchObject({ input: 1, cycle: null });
  });
});

describe('banking and repurposing', () => {
  test('clicking the output bank moves it to the inventory', () => {
    const store = furnaceSite(1);
    give(store, { 'Iron Ore': 1, Wood: 1 });
    load(store, 'Iron Ore', 1);
    load(store, 'Wood', 1);
    store.dispatch(simulateTicks(65));
    store.dispatch(bankSiteOutput(1, 'Iron Plate'));
    expect(store.getState().ingredients['Iron Plate'].count).toBe(1);
    expect(site(store, 1).output['Iron Plate']).toBe(0);
  });

  test('repurposing needs no machines (D8) and an empty output bank (D18)', () => {
    const store = furnaceSite(1);
    give(store, { 'Iron Ore': 1, Wood: 1 });
    load(store, 'Iron Ore', 1);
    load(store, 'Wood', 1);
    store.dispatch(simulateTicks(65));

    store.dispatch(repurposeSite(1));
    expect(lastAlert(store)).toBe('Remove every machine, inserter and Pipe Lane from this site first.');
    store.dispatch(removeMachineFromSite(1));
    store.dispatch(repurposeSite(1));
    expect(lastAlert(store)).toBe('Bank this site\'s output before repurposing it.');
    store.dispatch(bankSiteOutput(1, 'Iron Plate'));
    store.dispatch(repurposeSite(1));
    expect(site(store, 1)).toMatchObject({ status: 'empty', purpose: null, machineType: null, recipeId: null });
  });
});

test('sites survive save and reload, mid-smelt', () => {
  const store = furnaceSite(1);
  give(store, { 'Iron Ore': 2, Wood: 1 });
  load(store, 'Iron Ore', 2);
  load(store, 'Wood', 1);
  store.dispatch(simulateTicks(30));
  clearOnce(store, 2);

  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  const reloaded = makeStore(mergeSaved(rootReducer(undefined, { type: '@@test/init' }), saved));
  expect(reloaded.getState().sites).toEqual(store.getState().sites);
});

test('the machine glow follows the old game: red for input or fuel, green smelting, amber bank full', () => {
  const store = furnaceSite(1);
  const glow = () => siteStatus(store.getState(), site(store, 1));
  expect(glow()).toBe('inputReq');                 // no ore yet
  give(store, { 'Iron Ore': 1, Wood: 1 });
  load(store, 'Iron Ore', 1);
  expect(glow()).toBe('fuelReq');                  // ore, but no fuel
  load(store, 'Wood', 1);
  store.dispatch(simulateTick());
  expect(glow()).toBe('active');                   // smelting

  const state = JSON.parse(JSON.stringify(store.getState()));
  state.sites.list[0].cycle = null;
  state.sites.list[0].output['Iron Plate'] = 50;   // bank full
  expect(siteStatus(state, state.sites.list[0])).toBe('outputFull');

  store.dispatch(removeMachineFromSite(1));
  expect(glow()).toBe('');                         // no machines, no glow
});
