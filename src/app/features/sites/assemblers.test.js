// Assembler sites (Phase 10 stage 10.2, D36).
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeSite1Store, electrify } from '../../../testUtils';
import { changeInventory } from '../../inventory';
import { simulateTicks } from '../../engine/simulateTick';
import { unlockItem } from '../research/researchSlice';
import { unlock } from '../ingredients/ingredientsSlice';
import {
  chooseMachineType, chooseRecipe, addMachineToSite, removeMachineFromSite, loadSite, repurposeSite,
  availableRecipes, slotLimit, isFluidItem, siteStatus, assemblerSiteNote,
} from './sitesThunks';
import { changeOutput, endCycle } from './sitesSlice';
import { consumerDemand } from '../power/consumers';
import { INGREDIENT_DEFS } from '../../../data/items';
import { feedTarget } from '../inserters/locations';
import { addInserter } from '../inserters/insertersThunks';
import { attachBeltLane } from '../belts/beltsThunks';
import Site from '../../../Components/Site';

const AM1 = 'Assembling Machine 1';
const site1 = (store) => store.getState().sites.list.find(s => s.id === 1);
const count = (store, name) => store.getState().ingredients[name].count;
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;

// Site 1 cleared, Automation done (Assembling Machine 1 unlocked), an assembler site with
// `machines` machines placed and `recipe` chosen.
const assemblerStore = ({ machines = 1, recipe = 'Gear' } = {}) => {
  const store = makeSite1Store();
  store.dispatch(unlockItem('automation1'));
  store.dispatch(unlock({ itemName: AM1 }));
  store.dispatch(unlock({ itemName: recipe }));
  store.dispatch(chooseMachineType(1, AM1));
  changeInventory(store.dispatch, AM1, machines);
  for (let i = 0; i < machines; i++) store.dispatch(addMachineToSite(1));
  store.dispatch(chooseRecipe(1, recipe));
  return store;
};

test('an Assembler site needs Assembling Machine 1 unlocked', () => {
  const store = makeSite1Store();
  store.dispatch(chooseMachineType(1, AM1));
  expect(site1(store).status).toBe('empty');
  store.dispatch(unlock({ itemName: AM1 }));
  store.dispatch(chooseMachineType(1, AM1));
  expect(site1(store)).toMatchObject({ status: 'active', purpose: 'assembler', machineType: AM1, inputs: {} });
});

test('recipes: unlocked hand-craftable items only, in items.js order (Q10.3)', () => {
  const store = assemblerStore();
  const recipes = availableRecipes(store.getState(), AM1);
  expect(recipes).toContain('Gear');
  expect(recipes).not.toContain('Brick');                      // smelted, not hand-craftable
  expect(recipes).not.toContain('Express Transport Belt');     // not hand-craftable (needs Lubricant)
  expect(recipes.every(name => store.getState().ingredients[name].unlocked)).toBe(true);
  // Assembling Machine 1 takes no fluids: fluid ingredients are recognised from the data
  expect([isFluidItem('Water'), isFluidItem('Steam'), isFluidItem('Crude Oil'), isFluidItem('Iron Plate')])
    .toEqual([true, true, true, false]);
});

test('each ingredient slot holds machines × its amount per craft (Q10.6)', () => {
  const store = assemblerStore({ machines: 3 });
  expect(slotLimit(site1(store), 'Iron Plate')).toBe(6);                                   // Gear: 2 Iron Plate
  expect(slotLimit({ ...site1(store), machines: 1, recipeId: 'Pipe Lane' }, 'Pipe')).toBe(100);   // never too small to craft
  expect(slotLimit(site1(store), 'Copper Plate')).toBe(0);                                 // not in the recipe
});

test('Add loads one ingredient at a time, up to the slot limit', () => {
  const store = assemblerStore();
  changeInventory(store.dispatch, 'Iron Plate', 5);
  for (let i = 0; i < 3; i++) store.dispatch(loadSite(1, 'Iron Plate'));
  expect(site1(store).inputs).toEqual({ 'Iron Plate': 2 });
  expect(count(store, 'Iron Plate')).toBe(3);
  expect(lastAlert(store)).toBe('Cannot add more Iron Plate, limit reached.');
  store.dispatch(loadSite(1, 'Copper Plate'));                 // not an ingredient: ignored
  expect(site1(store).inputs).toEqual({ 'Iron Plate': 2 });
});

test('removing a machine returns what is over the new limit', () => {
  const store = assemblerStore({ machines: 2 });
  changeInventory(store.dispatch, 'Iron Plate', 4);
  for (let i = 0; i < 4; i++) store.dispatch(loadSite(1, 'Iron Plate'));
  store.dispatch(removeMachineFromSite(1));
  expect(site1(store).inputs['Iron Plate']).toBe(2);
  expect(count(store, 'Iron Plate')).toBe(2);
  expect(store.getState().ingredients[AM1].idleCount).toBe(1);
});

test('the recipe can only change while the ingredient slots are empty', () => {
  const store = assemblerStore();
  store.dispatch(unlock({ itemName: 'Pipe' }));
  changeInventory(store.dispatch, 'Iron Plate', 1);
  store.dispatch(loadSite(1, 'Iron Plate'));
  store.dispatch(chooseRecipe(1, 'Pipe'));
  expect(site1(store).recipeId).toBe('Gear');
  expect(lastAlert(store)).toBe('Empty this site\'s input before changing its recipe.');
  store.dispatch(removeMachineFromSite(1));                     // the refund empties the slot
  store.dispatch(chooseRecipe(1, 'Pipe'));
  expect(site1(store).recipeId).toBe('Pipe');
});

// --- Stage 10.3: assembling ---------------------------------------------------

// An assembler store with site 1 powered and each ingredient loaded `crafts` crafts' worth.
const runningStore = ({ machines = 1, recipe = 'Gear', crafts = 1 } = {}) => {
  const store = assemblerStore({ machines, recipe });
  electrify(store, 'site:1');
  for (const [item, n] of Object.entries(INGREDIENT_DEFS[recipe].cost)) {
    changeInventory(store.dispatch, item, n * crafts);
    for (let i = 0; i < n * crafts; i++) store.dispatch(loadSite(1, item));
  }
  return store;
};

test('a powered assembler makes a Gear in 1 s: 0.5 s craft ÷ crafting speed 0.5, into the bank', () => {
  const store = runningStore();
  store.dispatch(simulateTicks(1));                       // the craft starts and takes its 2 Iron Plate
  expect(site1(store).inputs['Iron Plate']).toBe(0);
  expect(site1(store).cycle).not.toBeNull();
  store.dispatch(simulateTicks(19));
  expect(site1(store).output.Gear || 0).toBe(0);
  store.dispatch(simulateTicks(1));                       // 20 ticks of work = 1 s
  expect(site1(store).output.Gear).toBe(1);
  expect(site1(store).cycle).toBeNull();                  // nothing left to start
});

test('more machines on a site craft faster (shared cycle, the furnace model)', () => {
  const store = runningStore({ machines: 2, crafts: 2 });
  store.dispatch(simulateTicks(1 + 10));                  // 2 machines: 10 ticks per craft
  expect(site1(store).output.Gear).toBe(1);
  store.dispatch(simulateTicks(10));
  expect(site1(store).output.Gear).toBe(2);
});

test('the recipe multiplier is paid out (Wire: 1 Copper Plate makes 2)', () => {
  const store = runningStore({ recipe: 'Wire' });
  store.dispatch(simulateTicks(21));
  expect(site1(store).output.Wire).toBe(2);
});

test('no power: nothing is made, the glow flashes red and the note says why', () => {
  const store = assemblerStore();
  changeInventory(store.dispatch, 'Iron Plate', 2);
  store.dispatch(loadSite(1, 'Iron Plate'));
  store.dispatch(loadSite(1, 'Iron Plate'));
  store.dispatch(simulateTicks(100));
  expect(site1(store).inputs['Iron Plate']).toBe(2);
  expect(site1(store).output).toEqual({});
  expect(siteStatus(store.getState(), site1(store))).toBe('fuelReq');
  expect(assemblerSiteNote(store.getState(), site1(store))).toBe('No power: attach a Pole Lane to connect this site.');
  expect(feedTarget(store.getState(), 'site:1').inputName).toBeNull();   // it has slots, not one input
});

test('glow and note: missing ingredients, working, bank full', () => {
  const store = assemblerStore();
  electrify(store, 'site:1');
  const glow = () => siteStatus(store.getState(), site1(store));
  const note = () => assemblerSiteNote(store.getState(), site1(store));
  expect([glow(), note()]).toEqual(['inputReq', 'Each craft needs 2 Iron Plate.']);
  changeInventory(store.dispatch, 'Iron Plate', 2);
  store.dispatch(loadSite(1, 'Iron Plate'));
  store.dispatch(loadSite(1, 'Iron Plate'));
  store.dispatch(simulateTicks(1));
  expect([glow(), note()]).toEqual(['active', 'Making Gear.']);
  store.dispatch(changeOutput({ siteId: 1, itemName: 'Gear', amount: 1000 }));   // far past the storage cap
  store.dispatch(endCycle(1));
  expect([glow(), note()]).toEqual(['outputFull', 'The Gear bank is full: bank it to keep going.']);
});

test('power demand: 75 kW per machine while assembling, 2.5 kW idle', () => {
  const store = runningStore({ machines: 2, crafts: 2 });
  expect(consumerDemand(store.getState())).toBe(5);       // 2 idle × 2.5
  store.dispatch(simulateTicks(1));
  expect(consumerDemand(store.getState())).toBe(150);     // 2 working × 75
});

test('removing a machine mid-craft loses that craft (D18)', () => {
  const store = runningStore({ machines: 2 });
  store.dispatch(simulateTicks(1));
  store.dispatch(removeMachineFromSite(1));
  store.dispatch(simulateTicks(40));
  expect(site1(store).output.Gear || 0).toBe(0);
  expect(site1(store).inputs['Iron Plate'] || 0).toBe(0);
});

// --- Stage 10.4: inserters and belts -------------------------------------------

// A Burner Inserter on site 1, with Wood for its own fuel.
const addBurnerInserter = (store) => {
  changeInventory(store.dispatch, 'Wood', 5);
  changeInventory(store.dispatch, 'Burner Inserter', 1);
  store.dispatch(addInserter('site:1', 'Burner Inserter'));
};

test('inserters fill each slot to 20% of its limit, but never less than one craft (Q10.7)', () => {
  // Unpowered, so nothing is crafted and the slots show where the inserters stop.
  const small = assemblerStore({ machines: 1, recipe: 'Electronic Circuit' });   // 1 Iron Plate + 3 Wire
  changeInventory(small.dispatch, 'Iron Plate', 20);
  changeInventory(small.dispatch, 'Wire', 20);
  addBurnerInserter(small);
  small.dispatch(simulateTicks(1000));
  expect(site1(small).inputs).toEqual({ 'Iron Plate': 1, Wire: 3 });           // one craft each, in recipe order

  const big = assemblerStore({ machines: 10 });                                  // Gear: limit 20 Iron Plate
  changeInventory(big.dispatch, 'Iron Plate', 20);
  addBurnerInserter(big);
  big.dispatch(simulateTicks(1000));
  expect(site1(big).inputs['Iron Plate']).toBe(4);                              // 20% of 20
});

test('Phase 10 acceptance: a powered assembler site makes Gears from Iron Plate using inserter feed', () => {
  const store = assemblerStore();
  electrify(store, 'site:1');
  changeInventory(store.dispatch, 'Iron Plate', 10);
  addBurnerInserter(store);
  store.dispatch(simulateTicks(1200));                                           // 60 s
  expect(site1(store).output.Gear).toBe(5);                                      // all 10 Iron Plate used
  expect(count(store, 'Iron Plate')).toBe(0);
});

test('a Belt Lane carries an assembler site\'s bank to the inventory (D28)', () => {
  const store = assemblerStore();
  store.dispatch(changeOutput({ siteId: 1, itemName: 'Gear', amount: 2 }));
  changeInventory(store.dispatch, 'Belt Lane', 1);
  store.dispatch(attachBeltLane('site:1', 'Belt Lane'));
  store.dispatch(simulateTicks(11));
  expect(count(store, 'Gear')).toBe(1);
  expect(site1(store).output.Gear).toBe(1);
});

test('repurposing an emptied assembler site', () => {
  const store = assemblerStore();
  store.dispatch(removeMachineFromSite(1));
  store.dispatch(repurposeSite(1));
  expect(site1(store)).toMatchObject({ status: 'empty', purpose: null, inputs: {} });
});

test('the site menu offers Assembler after Automation; the panel shows recipe and ingredient slots', () => {
  const store = makeSite1Store();
  store.dispatch(unlock({ itemName: AM1 }));
  render(<Provider store={store}><Site siteId={1} /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Select function' }));
  expect(screen.queryByText('Assembler')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Select function' }));      // close, research, reopen
  act(() => { store.dispatch(unlockItem('automation1')); });
  fireEvent.click(screen.getByRole('button', { name: 'Select function' }));
  fireEvent.click(screen.getByText('Assembler'));
  fireEvent.click(screen.getByText(AM1));
  expect(screen.getByText(`Site #1: ${AM1}`)).toBeInTheDocument();

  act(() => { store.dispatch(unlock({ itemName: 'Gear' })); });
  fireEvent.click(screen.getByRole('button', { name: 'Gear' }));
  expect(screen.getByText('Ingredients')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add Iron Plate' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Bank Gear from site 1' })).toBeInTheDocument();
});
