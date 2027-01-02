// Health (stage 11.6a, D48): Factorio's max health, damaged-unit tracking, healthy-first removal.
import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { simulateTick } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { makeSite1Store } from '../../../testUtils';
import { unlock } from '../ingredients/ingredientsSlice';
import { chooseMachineType, chooseRecipe, addMachineToSite, removeMachineFromSite } from '../sites/sitesThunks';
import { addInserter } from '../inserters/insertersThunks';
import { addDrill } from '../drills/drillsThunks';
import { setDamaged } from './healthSlice';
import { unitKey, maxHealthOf, isTargetable, placedUnits, damagedAt } from './health';
import { INGREDIENT_DEFS } from '../../../data/items';
import App from '../../../App';

const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const FURNACES = unitKey('site:1', 'Stone Furnace');

// Site 1 with n Stone Furnaces placed.
const furnaces = (n) => {
  const store = makeSite1Store();
  ['Stone Furnace', 'Iron Plate'].forEach(name => store.dispatch(unlock({ itemName: name })));
  give(store, { 'Stone Furnace': n });
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, 'Iron Plate'));
  for (let i = 0; i < n; i++) store.dispatch(addMachineToSite(1));
  return store;
};

test("Factorio's max health on every targetable machine (D25, all 15 accepted) and the defences (D53); lanes have none", () => {
  expect(Object.fromEntries(Object.keys(INGREDIENT_DEFS).filter(isTargetable).map(n => [n, maxHealthOf(n)]))).toEqual({
    'Burner Inserter': 100, 'Inserter': 150, 'Long Inserter': 160, 'Fast Inserter': 150, 'Filter Inserter': 150, 'Stack Inserter': 160, 'Stack Filter Inserter': 160,
    'Boiler': 200, 'Steam Engine': 400, 'Burner Drill': 150, 'Electric Drill': 300, 'Offshore Pump': 150,
    'Stone Furnace': 200, 'Steel Furnace': 300, 'Electric Furnace': 350, 'Assembling Machine 1': 300, 'Lab': 150,
    'Gun Turret': 400, 'Stone Wall': 350,
  });
  for (const lane of ['Belt Lane', 'Pipe Lane', 'Pole Lane']) expect(isTargetable(lane)).toBe(false);
  // every machine is targetable
  expect(Object.keys(INGREDIENT_DEFS).filter(n => INGREDIENT_DEFS[n].isMachine && !isTargetable(n))).toEqual([]);
});

test('placedUnits counts site machines, inserters and drills by location', () => {
  const store = furnaces(2);
  give(store, { 'Burner Inserter': 3, 'Electric Drill': 1 });
  store.dispatch(unlock({ itemName: 'Burner Inserter' }));
  store.dispatch(addInserter('site:1', 'Burner Inserter'));
  store.dispatch(addDrill('Stone', 'Electric Drill'));
  expect(placedUnits(store.getState())).toEqual({
    [FURNACES]: 2,
    'site:1|Burner Inserter': 1,
    'patch:Stone|Electric Drill': 1,
  });
});

test('healthy furnaces come off first; the damaged one stays until it is the last', () => {
  const store = furnaces(3);
  store.dispatch(setDamaged({ key: FURNACES, hps: [120, 50] }));
  expect(damagedAt(store.getState(), 'site:1', 'Stone Furnace', 3)).toEqual([50, 120]);   // lowest first

  store.dispatch(removeMachineFromSite(1));       // 3 → 2: the healthy one came off
  store.dispatch(simulateTick());
  expect(store.getState().health.damaged[FURNACES]).toEqual([50, 120]);

  store.dispatch(removeMachineFromSite(1));       // 2 → 1: only damaged left, the least damaged goes
  store.dispatch(simulateTick());
  expect(store.getState().health.damaged[FURNACES]).toEqual([50]);
  expect(store.getState().ingredients['Stone Furnace'].idleCount).toBe(2);   // back whole: inventory carries no damage

  store.dispatch(removeMachineFromSite(1));
  store.dispatch(simulateTick());
  expect(store.getState().health.damaged).toEqual({});
});

test('the health list is saved; old saves start with nothing damaged', () => {
  const store = furnaces(2);
  store.dispatch(setDamaged({ key: FURNACES, hps: [77] }));
  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  const fresh = rootReducer(undefined, { type: '@@init' });
  expect(makeStore(mergeSaved(fresh, saved)).getState().health.damaged).toEqual({ [FURNACES]: [77] });
  const { health: _omit, ...oldSave } = saved;
  expect(makeStore(mergeSaved(fresh, oldSave)).getState().health.damaged).toEqual({});
});

test('a damaged stack shows "n damaged" with the worst health in its title; nothing at full health', () => {
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  jest.useFakeTimers();
  const store = furnaces(3);
  const { unmount } = render(<Provider store={store}><App /></Provider>);
  expect(screen.queryByRole('status', { name: /damaged Stone Furnace/ })).not.toBeInTheDocument();
  unmount();

  store.dispatch(setDamaged({ key: FURNACES, hps: [150, 30] }));
  render(<Provider store={store}><App /></Provider>);
  const note = screen.getByRole('status', { name: '2 damaged Stone Furnace' });
  expect(note).toHaveTextContent('2 damaged');
  expect(note).toHaveAttribute('title', 'Stone Furnace: 30 / 200, 150 / 200 health');
  jest.useRealTimers();
});
