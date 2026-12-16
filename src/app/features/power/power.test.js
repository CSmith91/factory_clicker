// The power network (Phase 8 stage 8.6): balance, fuel and water use, the gauge and the Power screen.
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize } from '../../persistence';
import { unlock } from '../ingredients/ingredientsSlice';
import { unlock as unlockOre } from '../ores/oresSlice';
import { unlockItem } from '../research/researchSlice';
import { choosePower, addMachineToSite, addEngineToSite, loadSite, siteStatus } from '../sites/sitesThunks';
import { addPump, spareFluid } from '../pumps/pumpsThunks';
import { attachPipeLane } from '../attachments/attachmentsThunks';
import { changeTestLoad } from './powerSlice';
import { makeSite1Store, electrify } from '../../../testUtils';
import { computeBalance, loadFraction, gaugeLevel } from './powerThunks';
import PowerScreen from '../../../Components/PowerScreen';

const site = (store, id) => store.getState().sites.list.find(s => s.id === id);

// All three sites cleared, Boilers and Pump water researched, plenty of machines owned.
const powerWorld = ({ pumps = 1 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const sites = { ...initial.sites, list: initial.sites.list.map(s => ({ ...s, status: 'empty' })) };
  const store = makeStore({ ...initial, sites });
  store.dispatch(unlockItem('boiler'));
  store.dispatch(unlockItem('water'));
  ['Boiler', 'Steam Engine', 'Pipe Lane', 'Offshore Pump'].forEach(itemName => store.dispatch(unlock({ itemName })));
  store.dispatch(unlockOre({ itemName: 'Water' }));
  for (const [name, n] of Object.entries({ Boiler: 30, 'Steam Engine': 30, 'Pipe Lane': 3, 'Offshore Pump': pumps })) {
    changeInventory(store.dispatch, name, n);
  }
  for (let i = 0; i < pumps; i++) store.dispatch(addPump('Water', 'Offshore Pump'));
  return store;
};

// Make site `id` a piped Power site with the given boilers and engines, fuelled with `wood` Wood.
const buildSite = (store, id, { boilers = 1, engines = 2, wood = 10 } = {}) => {
  store.dispatch(choosePower(id));
  for (let i = 0; i < boilers; i++) store.dispatch(addMachineToSite(id));
  for (let i = 0; i < engines; i++) store.dispatch(addEngineToSite(id));
  changeInventory(store.dispatch, 'Wood', wood);
  for (let i = 0; i < wood; i++) store.dispatch(loadSite(id, 'Wood'));
  store.dispatch(attachPipeLane(id));
};

test('no demand: nothing burns and no water is drawn (8.6 acceptance)', () => {
  const store = powerWorld();
  buildSite(store, 1);
  store.dispatch(simulateTicks(200));
  expect(site(store, 1).fuel.Wood).toBe(10);
  expect(spareFluid(store.getState(), 'Water')).toBe(1200);
  expect(store.getState().power).toMatchObject({ demand: 0, output: 0, capacity: 1800 });   // ready to make 1,800 kW
  expect(siteStatus(store.getState(), site(store, 1))).toBe('outputFull');   // amber: ready, no demand
});

test('demand burns fuel at output ÷ 1000 MJ/s and lowers the Water tile (8.6 acceptance)', () => {
  const store = powerWorld();
  buildSite(store, 1);                       // 1 boiler (60 steam/s = 1,800 kW) + 2 engines (1,800 kW)
  store.dispatch(changeTestLoad(900));
  store.dispatch(simulateTicks(20));         // one second
  expect(store.getState().power).toMatchObject({ demand: 900, capacity: 1800, output: 900, satisfaction: 1 });
  // 900 kW for 1 s = 0.9 MJ; Wood holds 2 MJ, so 0.45 Wood burnt
  expect(site(store, 1).fuel.Wood).toBeCloseTo(9.55, 6);
  // 900 kW ÷ 30 kJ = 30 steam/s = 30 water/s
  expect(spareFluid(store.getState(), 'Water')).toBe(1170);
  expect(siteStatus(store.getState(), site(store, 1))).toBe('active');
});

test('capacity is limited by engines: 1 boiler + 1 engine = 900 kW', () => {
  const store = powerWorld();
  buildSite(store, 1, { engines: 1 });
  expect(computeBalance({ ...store.getState(), power: { ...store.getState().power, testLoad: 5000 } }).capacity).toBe(900);
});

test('no fuel, no water or no pump: no capacity', () => {
  const store = powerWorld({ pumps: 0 });
  buildSite(store, 1);
  store.dispatch(changeTestLoad(900));
  store.dispatch(simulateTicks(20));
  expect(store.getState().power.capacity).toBe(0);
  expect(site(store, 1).fuel.Wood).toBe(10);
});

test('too little water for every boiler: all sites are scaled down together (1 pump = 20 boilers)', () => {
  const store = powerWorld();
  buildSite(store, 1, { boilers: 10, engines: 10 });
  buildSite(store, 2, { boilers: 10, engines: 10 });
  buildSite(store, 3, { boilers: 5, engines: 10 });   // 25 boilers want 1,500 water/s; 1 pump gives 1,200
  const state = store.getState();
  const b = computeBalance({ ...state, power: { ...state.power, testLoad: 100000 } });
  // steam × 0.8: sites 1 and 2 make 480 steam/s (14,400 kW, under their 9,000 kW engines), site 3 240 (7,200 kW)
  expect(b.sites[1].capacity).toBe(9000);
  expect(b.sites[3].capacity).toBeCloseTo(7200, 6);
  expect(b.waterDraw).toBeLessThanOrEqual(1200);
});

test('overload: satisfaction = capacity ÷ demand, load over 100% turns the gauge red (Q8.2)', () => {
  const store = powerWorld();
  buildSite(store, 1);
  store.dispatch(changeTestLoad(3600));
  store.dispatch(simulateTicks(1));
  const balance = store.getState().power;
  expect(balance).toMatchObject({ capacity: 1800, output: 1800, satisfaction: 0.5 });
  expect(loadFraction(balance)).toBe(2);
  expect(gaugeLevel(loadFraction(balance))).toBe('short');
});

test('gauge colours on one scale: green < 90%, amber 90-100%, red over 100%, idle with no demand', () => {
  expect(gaugeLevel(null)).toBe('idle');
  expect(gaugeLevel(0.4)).toBe('ok');
  expect(gaugeLevel(0.9)).toBe('near');
  expect(gaugeLevel(1)).toBe('near');
  expect(gaugeLevel(1.05)).toBe('short');
  expect(loadFraction({ demand: 500, capacity: 0 })).toBe(Infinity);
});

test('the balance is not saved (recomputed every tick)', () => {
  const store = powerWorld();
  expect(serialize(store.getState()).power).toBeUndefined();
});

test('the ⚡ gauge appears after the Boilers research; it and P open the Power screen', () => {
  const store = makeStore();
  const { unmount } = render(<Provider store={store}><PowerScreen /></Provider>);
  expect(screen.queryByRole('button', { name: /^Power/ })).not.toBeInTheDocument();
  unmount();

  const world = powerWorld();
  buildSite(world, 1);
  render(<Provider store={world}><PowerScreen /></Provider>);
  expect(screen.getByRole('button', { name: 'Power: no demand' })).toHaveTextContent('Power —');
  fireEvent.keyDown(window, { key: 'p' });
  expect(screen.getByRole('dialog', { name: 'Power' })).toBeInTheDocument();
  expect(screen.getByText('#1')).toBeInTheDocument();
  act(() => { world.dispatch(changeTestLoad(900)); world.dispatch(simulateTicks(1)); });
  expect(screen.getByLabelText('Generated')).toHaveTextContent('900 kW');
  expect(screen.getByRole('button', { name: 'Power: 50% load' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('each Power site reports the steam its boilers can make and the steam its engines use', () => {
  const store = makeSite1Store();
  electrify(store, 'patch:Stone');
  store.dispatch(changeTestLoad(180));
  const b = computeBalance(store.getState());
  expect(b.sites[2].steam).toBe(60);              // 1 boiler × 60/s
  expect(b.sites[2].steamUsed).toBeCloseTo(6, 6); // 180 kW ÷ 30 kJ
});
