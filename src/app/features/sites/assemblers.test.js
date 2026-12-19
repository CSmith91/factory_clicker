// Assembler sites (Phase 10 stage 10.2, D36).
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeSite1Store } from '../../../testUtils';
import { changeInventory } from '../../inventory';
import { simulateTicks } from '../../engine/simulateTick';
import { unlockItem } from '../research/researchSlice';
import { unlock } from '../ingredients/ingredientsSlice';
import {
  chooseMachineType, chooseRecipe, addMachineToSite, removeMachineFromSite, loadSite, repurposeSite,
  availableRecipes, slotLimit, isFluidItem, siteStatus,
} from './sitesThunks';
import { feedTarget } from '../inserters/locations';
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

test('until stage 10.3 an assembler site does not run, glow, or take inserter input', () => {
  const store = assemblerStore();
  changeInventory(store.dispatch, 'Iron Plate', 2);
  store.dispatch(loadSite(1, 'Iron Plate'));
  store.dispatch(loadSite(1, 'Iron Plate'));
  store.dispatch(simulateTicks(100));
  expect(site1(store).inputs['Iron Plate']).toBe(2);
  expect(site1(store).output).toEqual({});
  expect(siteStatus(store.getState(), site1(store))).toBe('');
  expect(feedTarget(store.getState(), 'site:1').inputName).toBeNull();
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
