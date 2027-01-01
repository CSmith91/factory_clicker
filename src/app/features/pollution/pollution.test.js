// Pollution made (Phase 11 stage 11.1, D40/D41).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { makeSite1Store } from '../../../testUtils';
import { simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { unlock, incrementIngredientCount } from '../ingredients/ingredientsSlice';
import { chooseMachineType, chooseRecipe, addMachineToSite, loadSite } from '../sites/sitesThunks';
import { pollutionSources, pollutionPerMinute, absorptionPerMinute, forestRows, evolutionShares, TICKS_PER_MINUTE } from './pollutionThunks';
import { EVOLUTION_PER_NEST } from '../../../data/enemies';
import { addPollution, raiseEvolution } from './pollutionSlice';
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
    .toEqual([{ loc: 'site:1', where: 'Site #1', machine: 'Stone Furnace', count: 3, perMinute: 6 }]);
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
  expect(pollutionSources(state)).toEqual([{ loc: 'patch:Stone', where: 'Stone patch', machine: 'Burner Drill', count: 2, perMinute: 24 }]);
});

// Site 1 as a real Stone Furnace site with 10 Iron Ore and 10 Wood loaded (32 s of smelting)
const realFurnace = () => {
  const store = makeSite1Store();
  ['Stone Furnace', 'Iron Plate'].forEach(itemName => store.dispatch(unlock({ itemName })));
  changeInventory(store.dispatch, 'Stone Furnace', 1);
  changeInventory(store.dispatch, 'Iron Ore', 10);
  changeInventory(store.dispatch, 'Wood', 10);
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, 'Iron Plate'));
  store.dispatch(addMachineToSite(1));
  for (let i = 0; i < 10; i++) { store.dispatch(loadSite(1, 'Iron Ore')); store.dispatch(loadSite(1, 'Wood')); }
  return store;
};

test('the tick: a working Stone Furnace makes 2 a minute, and the forest absorbs it', () => {
  const store = realFurnace();
  store.dispatch(simulateTicks(TICKS_PER_MINUTE / 6));           // 10 s of smelting
  expect(store.getState().pollution.made).toBeCloseTo(2 / 6, 2);
  // 11.2: the forest (60/min, D45) absorbs all of it, so nothing is left in the pool
  expect(store.getState().pollution.pool).toBe(0);
  expect(store.getState().pollution.absorbed).toBeCloseTo(store.getState().pollution.made, 10);
});

test('the pool is saved; older saves start with none', () => {
  const store = makeStore();
  store.dispatch(addPollution(12.5));
  const saved = serialize(store.getState());
  expect(saved.pollution).toMatchObject({ pool: 12.5, made: 12.5, absorbed: 0 });
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const { pollution, ...older } = saved;
  expect(mergeSaved(initial, older).pollution).toEqual(initial.pollution);
  // An 11.1 save (no `absorbed`) gets the new field's default
  expect(mergeSaved(initial, { ...saved, pollution: { pool: 3, made: 5 } }).pollution).toEqual({ ...initial.pollution, pool: 3, made: 5 });
});

test('the Pollution screen shows the rate, the pool and each polluter', () => {
  const store = makeStore(withSite({ purpose: 'furnace', machineType: 'Stone Furnace', machines: 3, cycle: CYCLE }));
  store.dispatch(addPollution(7.25));
  render(<Provider store={store}><PollutionScreen /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Pollution 6/min' }));
  expect(screen.getByLabelText('Pool')).toHaveTextContent('7.3');
  expect(screen.getByRole('row', { name: 'Site #1 Stone Furnace 3 6 /min' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

// ---- Stage 11.2: forest absorption (D42: halves at 500 Wood per row; D45: 60 /min per row) ----
const forestState = ({ rows = 1, wood = 0, pool = 0 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = Array.from({ length: rows * 3 }, (_, i) => ({ ...initial.sites.list[0], id: i + 1 }));
  return {
    ...initial,
    sites: { ...initial.sites, list },
    ores: { ...initial.ores, Wood: { ...initial.ores.Wood, harvested: wood } },
    pollution: { ...initial.pollution, pool },
  };
};

test('the forest curve: full at 0 Wood, half at 500, a quarter at 1500, never 0', () => {
  expect(absorptionPerMinute(forestState())).toBe(60);
  expect(absorptionPerMinute(forestState({ wood: 500 }))).toBe(30);
  expect(absorptionPerMinute(forestState({ wood: 1500 }))).toBe(15);
  expect(absorptionPerMinute(forestState({ wood: 1e9 }))).toBeGreaterThan(0);
});

test('each row found adds forest: double the capacity and the half-point', () => {
  expect(forestRows(forestState({ rows: 2 }))).toBe(2);
  expect(absorptionPerMinute(forestState({ rows: 2 }))).toBe(120);
  expect(absorptionPerMinute(forestState({ rows: 2, wood: 1000 }))).toBe(60);   // half, at 2 × 500
});

test('the trees empty the pool at their rate, never below 0', () => {
  const store = makeStore(forestState({ pool: 4 }));
  store.dispatch(simulateTicks(TICKS_PER_MINUTE / 60));                   // 1 s: 60/min = 1
  expect(store.getState().pollution.pool).toBeCloseTo(3, 6);
  expect(store.getState().pollution.absorbed).toBeCloseTo(1, 6);
  store.dispatch(simulateTicks(TICKS_PER_MINUTE / 6));                    // 10 s more: empty
  expect(store.getState().pollution.pool).toBe(0);
  expect(store.getState().pollution.absorbed).toBeCloseTo(4, 6);
});

test('the screen: what the trees absorb and how strong the forest is', () => {
  const store = makeStore(forestState({ wood: 500, pool: 3 }));
  render(<Provider store={store}><PollutionScreen /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: /^Pollution/ }));
  expect(screen.getByLabelText('Absorbed')).toHaveTextContent('30 /min');
  expect(screen.getByLabelText('Forest')).toHaveTextContent('1 row of forest can absorb up to 30 /min: 50% of full strength after 500 Wood harvested.');
});

// ---- Stage 11.3: evolution (D43: Factorio's factors, squashed) ----
test('time alone: one game hour of an empty base is about 0.0143 (Factorio: 0.000004/s, squashed)', () => {
  const store = makeStore();
  store.dispatch(simulateTicks(TICKS_PER_MINUTE * 60));
  const { evolution, evolutionFrom } = store.getState().pollution;
  expect(evolutionFrom.time).toBeCloseTo(0.0144, 6);         // unsquashed: 3600 × 0.000004
  expect(evolution).toBeCloseTo(1 - Math.exp(-0.0144), 5);   // squashed: a little less
  expect(evolutionShares(store.getState())).toEqual({ time: 1, pollution: 0, nests: 0 });
});

test('pollution made raises it too, by 0.0000009 per unit, whether or not the trees absorb it', () => {
  const store = realFurnace();
  store.dispatch(simulateTicks(TICKS_PER_MINUTE / 6));         // 10 s: 1/3 made, all absorbed by the forest
  const { evolutionFrom, pool, made } = store.getState().pollution;
  expect(pool).toBe(0);
  expect(evolutionFrom.pollution).toBeCloseTo(made * 0.0000009, 12);
  expect(evolutionFrom.time).toBeCloseTo(10 * 0.000004, 12);
  expect(evolutionShares(store.getState()).pollution).toBeCloseTo(made * 0.0000009 / (made * 0.0000009 + 0.00004), 6);
});

test('squashing: each increase is multiplied by (1 - evolution), so it never reaches 1', () => {
  const store = makeStore();
  store.dispatch(raiseEvolution({ source: 'nests', amount: 0.5 }));
  store.dispatch(raiseEvolution({ source: 'nests', amount: 0.5 }));
  expect(store.getState().pollution.evolution).toBe(0.75);    // 0.5, then 0.5 × (1 - 0.5)
  for (let i = 0; i < 2000; i++) store.dispatch(raiseEvolution({ source: 'nests', amount: EVOLUTION_PER_NEST * 100 }));
  expect(store.getState().pollution.evolution).toBeLessThan(1);
  expect(store.getState().pollution.evolutionFrom.nests).toBeCloseTo(1 + 2000 * 0.2, 6);   // unsquashed total
});

test('the screen shows evolution with 4 decimals and each source\'s share', () => {
  const store = makeStore();
  store.dispatch(raiseEvolution({ source: 'time', amount: 0.003 }));
  store.dispatch(raiseEvolution({ source: 'pollution', amount: 0.001 }));
  render(<Provider store={store}><PollutionScreen /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: /^Pollution/ }));
  expect(screen.getByLabelText('Evolution')).toHaveTextContent(
    'The enemy has evolved to 0.0040 (0.40%). From time 75%, pollution 25%, nests destroyed 0%.');
});

test('11.4 acceptance, through the real tick: a polluting base whose player owns a Pistol gets a wave; the alert waits for its first damage (D53)', () => {
  const store = realFurnace();                                   // evolution 0: waves of 1 biter (300 reach + 4)
  store.dispatch(incrementIngredientCount({ itemName: 'Pistol', amount: 1 }));   // armed: attacks can begin
  store.dispatch(addPollution(310));
  store.dispatch(simulateTicks(3));                              // tick 1 starts the cycle and arms; the wave follows
  expect(store.getState().pollution).toMatchObject({ attacks: 1, lastAttack: { biters: 1, where: 'Site #1' } });
  expect(store.getState().pollution.pool).toBeLessThan(310 - 4 + 0.01);
  const texts = () => store.getState().notifications.messages.map(m => m.text);
  expect(texts()).not.toContain('Attack! 1 small biter attacked Site #1.');   // approaching: no alert yet
  store.dispatch(simulateTicks(20 * 10 + 40));                   // 10 s approach, ~1.5 s closing in, no walls
  expect(texts()).toContain('Attack! 1 small biter attacked Site #1.');
});
