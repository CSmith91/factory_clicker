// Power sites (Phase 8 stage 8.4): Boilers + Steam Engines on one site (Q8.11: 10 of each).
import { simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { makeSite1Store } from '../../../testUtils';
import { unlock } from '../ingredients/ingredientsSlice';
import { unlockItem } from '../research/researchSlice';
import { makeStore, rootReducer } from '../../store';
import { BASE_MACHINES_PER_SITE } from '../../../data/sites';
import {
  choosePower, addMachineToSite, removeMachineFromSite, addEngineToSite, removeEngineFromSite,
  loadSite, repurposeSite, siteStatus,
} from './sitesThunks';
import { addInserter } from '../inserters/insertersThunks';
import { siteKey } from '../inserters/locations';

const site1 = (store) => store.getState().sites.list[0];
const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;
const idle = (store, name) => store.getState().ingredients[name].idleCount;

// Site 1 cleared, the Boilers research done, and some Boilers and Steam Engines owned
const powerStore = ({ boilers = 2, engines = 3 } = {}) => {
  const store = makeSite1Store();
  store.dispatch(unlockItem('boiler'));
  ['Boiler', 'Steam Engine'].forEach(itemName => store.dispatch(unlock({ itemName })));
  give(store, { Boiler: boilers, 'Steam Engine': engines });
  store.dispatch(choosePower(1));
  return store;
};

test('Power can only be chosen after the Boilers research, on an empty site', () => {
  const store = makeSite1Store();
  store.dispatch(choosePower(1));
  expect(site1(store).status).toBe('empty');
  store.dispatch(unlockItem('boiler'));
  store.dispatch(choosePower(1));
  expect(site1(store)).toMatchObject({ status: 'active', purpose: 'power', machineType: 'Boiler', machines: 0, engines: 0 });
});

test('Boilers and Steam Engines are placed and removed through their idle pools (8.4 acceptance)', () => {
  const store = powerStore();
  store.dispatch(addMachineToSite(1));
  store.dispatch(addEngineToSite(1));
  store.dispatch(addEngineToSite(1));
  expect(site1(store)).toMatchObject({ machines: 1, engines: 2 });
  expect([idle(store, 'Boiler'), idle(store, 'Steam Engine')]).toEqual([1, 1]);

  store.dispatch(removeEngineFromSite(1));
  store.dispatch(removeMachineFromSite(1));
  expect(site1(store)).toMatchObject({ machines: 0, engines: 1 });
  expect([idle(store, 'Boiler'), idle(store, 'Steam Engine')]).toEqual([2, 2]);
});

test('Q8.11: each type is capped separately at the site cap (10 Boilers and 10 Steam Engines)', () => {
  const store = powerStore({ boilers: 12, engines: 12 });
  for (let i = 0; i < 11; i++) {
    store.dispatch(addMachineToSite(1));
    store.dispatch(addEngineToSite(1));
  }
  expect(site1(store)).toMatchObject({ machines: BASE_MACHINES_PER_SITE, engines: BASE_MACHINES_PER_SITE });
  expect(lastAlert(store)).toBe('This site is full (10 Steam Engines).');
});

test('no idle engines: the usual alert', () => {
  const store = powerStore({ engines: 0 });
  store.dispatch(addEngineToSite(1));
  expect(lastAlert(store)).toBe('No idle Steam Engines');
});

test('boilers are fuelled by hand: 10 per boiler, one fuel at a time (D21), and nothing burns yet', () => {
  const store = powerStore();
  give(store, { Wood: 15, Coal: 2 });
  store.dispatch(addMachineToSite(1));
  for (let i = 0; i < 11; i++) store.dispatch(loadSite(1, 'Wood'));
  expect(site1(store).fuel.Wood).toBe(10);
  expect(lastAlert(store)).toBe('Cannot add more Wood, limit reached.');
  store.dispatch(loadSite(1, 'Coal'));
  expect(lastAlert(store)).toMatch(/burning Wood/);

  store.dispatch(simulateTicks(200));   // no water (8.5) and no demand (8.6): no fuel used
  expect(site1(store).fuel.Wood).toBe(10);
});

test('boilers are fuelled by inserters (to 20% of the limit, D21)', () => {
  const store = powerStore();
  store.dispatch(unlock({ itemName: 'Burner Inserter' }));
  give(store, { Coal: 20, 'Burner Inserter': 1 });
  store.dispatch(addMachineToSite(1));
  store.dispatch(addInserter(siteKey(1), 'Burner Inserter'));
  store.dispatch(simulateTicks(400));
  expect(site1(store).fuel.Coal).toBe(2);   // 0.2 × 10 per boiler
});

test('boiler glow: none with no boilers, fuel needed, then no water', () => {
  const store = powerStore();
  const glow = () => siteStatus(store.getState(), site1(store));
  expect(glow()).toBe('');
  store.dispatch(addMachineToSite(1));
  expect(glow()).toBe('fuelReq');
  give(store, { Wood: 1 });
  store.dispatch(loadSite(1, 'Wood'));
  expect(glow()).toBe('inputReq');
});

test('removing a boiler refunds fuel over the new limit (D18); repurposing needs engines removed too', () => {
  const store = powerStore();
  give(store, { Wood: 10 });
  store.dispatch(addMachineToSite(1));
  store.dispatch(addEngineToSite(1));
  for (let i = 0; i < 10; i++) store.dispatch(loadSite(1, 'Wood'));
  store.dispatch(removeMachineFromSite(1));
  expect(site1(store).fuel.Wood).toBe(0);
  expect(store.getState().ores.Wood.count).toBe(10);

  store.dispatch(repurposeSite(1));
  expect(lastAlert(store)).toBe('Remove every machine, inserter and Pipe Lane from this site first.');
  store.dispatch(removeEngineFromSite(1));
  store.dispatch(repurposeSite(1));
  expect(site1(store)).toMatchObject({ status: 'empty', purpose: null, engines: 0 });
});

test('engines are saved; an older site without an engines field reads as 0', () => {
  const store = powerStore();
  store.dispatch(addEngineToSite(1));
  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  expect(saved.sites.list[0].engines).toBe(1);

  delete saved.sites.list[0].engines;
  const old = makeStore(mergeSaved(rootReducer(undefined, { type: 'init' }), saved));
  expect(old.getState().sites.list[0].engines).toBeUndefined();
  old.dispatch(addEngineToSite(1));                       // `engines || 0` + 1
  expect(old.getState().sites.list[0].engines).toBe(1);
  old.dispatch(removeEngineFromSite(1));
  old.dispatch(removeEngineFromSite(1));                  // never below 0
  expect(old.getState().sites.list[0].engines).toBe(0);
});
