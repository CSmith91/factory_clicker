// Stock minimums: inserters only take what is above them (user's request, 2026-12-16).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { makeSite1Store } from '../../../testUtils';
import { unlock } from '../ingredients/ingredientsSlice';
import { chooseMachineType, addMachineToSite, loadSite } from '../sites/sitesThunks';
import { addInserter, inserterGroup } from '../inserters/insertersThunks';
import { repairTool } from '../research/researchThunks';
import { decrementDurability } from '../tools/toolsSlice';
import { siteKey } from '../inserters/locations';
import { changeReserve } from './reservesSlice';
import Inventory from '../../../Components/Inventory';

const BI = 'Burner Inserter';
const count = (store, name) => (store.getState().ores[name] ?? store.getState().ingredients[name]).count;
const site1 = (store) => store.getState().sites.list[0];
const keep = (store, itemName, amount) => store.dispatch(changeReserve({ itemName, amount }));

// Site 1: a Stone Furnace on Iron Plate with one Burner Inserter
const fedFurnace = (items) => {
  const store = makeSite1Store();
  ['Stone Furnace', BI].forEach(itemName => store.dispatch(unlock({ itemName })));
  for (const [name, n] of Object.entries({ 'Stone Furnace': 1, [BI]: 1, ...items })) changeInventory(store.dispatch, name, n);
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(addMachineToSite(1));
  store.dispatch(addInserter(siteKey(1), BI));
  return store;
};

test('minimums go up and down in steps; 0 removes the entry', () => {
  const store = makeStore();
  keep(store, 'Wood', 5);
  keep(store, 'Wood', 5);
  expect(store.getState().reserves).toEqual({ Wood: 10 });
  keep(store, 'Wood', -15);
  expect(store.getState().reserves).toEqual({});
});

test('inserters feeding a machine stop at the minimum', () => {
  const store = fedFurnace({ Wood: 6, 'Iron Ore': 10 });
  keep(store, 'Wood', 5);
  store.dispatch(simulateTicks(400));
  // 6 Wood, keep 5: the inserter's own fuel and the furnace may take only 1 between them
  expect(count(store, 'Wood')).toBe(5);
});

test('a Burner Inserter with no fuel will not refuel itself from protected fuel', () => {
  const store = fedFurnace({ Wood: 5, 'Iron Ore': 10 });
  keep(store, 'Wood', 5);
  store.dispatch(simulateTicks(400));
  expect(count(store, 'Wood')).toBe(5);
  expect(inserterGroup(store.getState(), siteKey(1), BI).fuel).toEqual({});
  expect(site1(store).input).toBe(0);   // no fuel, so nothing delivered
});

test('without a minimum, inserters take as before', () => {
  const store = fedFurnace({ Wood: 6, 'Iron Ore': 10 });
  store.dispatch(simulateTicks(400));
  expect(count(store, 'Wood')).toBeLessThan(5);
});

test('the player\'s own actions ignore the minimum: hand-loading and repairs', () => {
  const store = fedFurnace({ Wood: 5 });
  keep(store, 'Wood', 5);
  store.dispatch(loadSite(1, 'Wood'));
  expect(count(store, 'Wood')).toBe(4);

  // The Hammer repair costs 5 Wood + 5 Stone (data/tools.js): it may use the protected Wood
  changeInventory(store.dispatch, 'Wood', 1);
  changeInventory(store.dispatch, 'Stone', 5);
  store.dispatch(decrementDurability({ toolName: 'Hammer', amount: 10 }));
  expect(store.dispatch(repairTool('Hammer'))).toBe(true);
  expect(count(store, 'Wood')).toBe(0);
});

test('minimums are saved; an old save without them loads with none', () => {
  const store = makeStore();
  keep(store, 'Coal', 10);
  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  expect(saved.reserves).toEqual({ Coal: 10 });
  const { reserves, ...oldSave } = saved;
  expect(mergeSaved(rootReducer(undefined, { type: 'init' }), oldSave).reserves).toEqual({});
});

test('Stock tile: the lock opens a Keep stepper; a set minimum shows on the lock', () => {
  const store = makeStore();
  render(<Provider store={store}><Inventory /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Minimum for Wood' }));
  fireEvent.click(screen.getByRole('button', { name: 'Raise minimum for Wood' }));
  fireEvent.click(screen.getByRole('button', { name: 'Raise minimum for Wood' }));
  expect(store.getState().reserves.Wood).toBe(10);
  expect(screen.getByRole('button', { name: 'Minimum for Wood' })).toHaveTextContent('10');
  fireEvent.click(screen.getByRole('button', { name: 'Lower minimum for Wood' }));
  expect(store.getState().reserves.Wood).toBe(5);
});
