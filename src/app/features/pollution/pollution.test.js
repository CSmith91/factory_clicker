// Pollution made (Phase 11 stage 11.1, D40/D41).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { makeSite1Store } from '../../../testUtils';
import { simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { unlock } from '../ingredients/ingredientsSlice';
import { chooseMachineType, chooseRecipe, addMachineToSite, loadSite } from '../sites/sitesThunks';
import { pollutionSources, pollutionPerMinute, TICKS_PER_MINUTE } from './pollutionThunks';
import { addPollution } from './pollutionSlice';
import PollutionScreen from '../../../Components/PollutionScreen';

// A state with site 1 replaced by `site` (and anything else in `extra`)
const withSite = (site, extra = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => (s.id === 1 ? { ...s, status: 'active', ...site } : s));
  return { ...initial, sites: { ...initial.sites, list }, ...extra };
};
const CYCLE = { work: 0 };

test('the data: Factorio pollution per minute on the polluting machines only', () => {
  const state = rootReducer(undefined, { type: '@@test/init' });
  const of = (machineType) => pollutionPerMinute(withSite({ purpose: 'furnace', machineType, machines: 1, cycle: CYCLE }));
  expect(of('Stone Furnace')).toBe(2);
  expect(of('Steel Furnace')).toBe(4);
  expect(of('Lab')).toBe(0);                         // labs don't pollute
  expect(pollutionPerMinute(state)).toBe(0);         // a new game: nothing
});

test('only working machines pollute, per machine placed', () => {
  expect(pollutionPerMinute(withSite({ purpose: 'furnace', machineType: 'Stone Furnace', machines: 3, cycle: null }))).toBe(0);
  expect(pollutionSources(withSite({ purpose: 'furnace', machineType: 'Stone Furnace', machines: 3, cycle: CYCLE })))
    .toEqual([{ where: 'Site #1', machine: 'Stone Furnace', count: 3, perMinute: 6 }]);
});

test('electric machines pollute in proportion to their power, nothing off the network', () => {
  const site = { purpose: 'assembler', machineType: 'Assembling Machine 1', machines: 2, cycle: CYCLE };
  expect(pollutionPerMinute(withSite(site))).toBe(0);   // no Pole Lane: not running
  const attachments = { 'site:1': { 'Pole Lane': 1 } };
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const powered = (satisfaction) => withSite(site, {
    attachments: { ...initial.attachments, ...attachments },
    power: { ...initial.power, satisfaction },
  });
  expect(pollutionPerMinute(powered(1))).toBe(8);
  expect(pollutionPerMinute(powered(0.5))).toBe(4);
});

test('boilers pollute by load: half load makes half of 30/min', () => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const at = (output) => pollutionPerMinute(withSite({ purpose: 'power', machineType: 'Boiler', machines: 2 },
    { power: { ...initial.power, sites: { 1: { output } } } }));
  expect(at(0)).toBe(0);
  expect(at(3600)).toBe(60);      // 2 boilers × 1800 kW: full load
  expect(at(1800)).toBe(30);      // half load
});

test('drills on a patch pollute while mining', () => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const state = { ...initial, drills: { Stone: { 'Burner Drill': { machines: 2, fuel: {}, cycle: CYCLE } } } };
  expect(pollutionSources(state)).toEqual([{ where: 'Stone patch', machine: 'Burner Drill', count: 2, perMinute: 24 }]);
});

test('the tick: a working Stone Furnace adds 2 a minute to the pool (11.1 acceptance)', () => {
  const store = makeSite1Store();
  ['Stone Furnace', 'Iron Plate'].forEach(itemName => store.dispatch(unlock({ itemName })));
  changeInventory(store.dispatch, 'Stone Furnace', 1);
  changeInventory(store.dispatch, 'Iron Ore', 10);
  changeInventory(store.dispatch, 'Wood', 10);
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, 'Iron Plate'));
  store.dispatch(addMachineToSite(1));
  for (let i = 0; i < 10; i++) { store.dispatch(loadSite(1, 'Iron Ore')); store.dispatch(loadSite(1, 'Wood')); }
  store.dispatch(simulateTicks(TICKS_PER_MINUTE / 6));           // 10 s of smelting
  expect(store.getState().pollution.pool).toBeCloseTo(2 / 6, 2);
  expect(store.getState().pollution.made).toBeCloseTo(store.getState().pollution.pool, 10);
});

test('the pool is saved; older saves start with none', () => {
  const store = makeStore();
  store.dispatch(addPollution(12.5));
  const saved = serialize(store.getState());
  expect(saved.pollution).toEqual({ pool: 12.5, made: 12.5 });
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const { pollution, ...older } = saved;
  expect(mergeSaved(initial, older).pollution).toEqual({ pool: 0, made: 0 });
});

test('the Pollution screen shows the rate, the pool and each polluter', () => {
  const store = makeStore(withSite({ purpose: 'furnace', machineType: 'Stone Furnace', machines: 3, cycle: CYCLE }));
  store.dispatch(addPollution(7.25));
  render(<Provider store={store}><PollutionScreen /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Pollution 6 /min' }));
  expect(screen.getByLabelText('Pool')).toHaveTextContent('7.3');
  expect(screen.getByRole('row', { name: 'Site #1 Stone Furnace 3 6 /min' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
