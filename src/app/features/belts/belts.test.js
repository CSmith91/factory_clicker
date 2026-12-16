// Belt Lanes as attachments (stage 8.8, Q8.15): they replace the 8-lane bus.
import { makeStore, rootReducer } from '../../store';
import { simulateTick, simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { loadSave, migrations, serialize, SAVE_KEY } from '../../persistence';
import { makeSite1Store } from '../../../testUtils';
import { getStorageLimit } from '../../selectors';
import { incrementBankCount } from '../patches/patchesSlice';
import { unlock } from '../ingredients/ingredientsSlice';
import { chooseMachineType, chooseRecipe, repurposeSite } from '../sites/sitesThunks';
import { changeOutput, setPurpose } from '../sites/sitesSlice';
import { attachBeltLane, detachBeltLane, beltRate, beltTarget, BELT_TYPES } from './beltsThunks';

const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const lanes = (store, loc, type = 'Belt Lane') => store.getState().attachments[loc]?.[type] || 0;
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;

// One Belt Lane on the Stone patch.
const beltStore = (n = 1, type = 'Belt Lane') => {
  const store = makeSite1Store();
  give(store, { [type]: n });
  for (let i = 0; i < n; i++) store.dispatch(attachBeltLane('patch:Stone', type));
  return store;
};

test('the three Belt Lane tiers keep their ownership cap of 4', () => {
  const { storage } = makeStore().getState();
  expect(BELT_TYPES).toEqual(['Belt Lane', 'Fast Belt Lane', 'Express Belt Lane']);
  for (const type of BELT_TYPES) expect(getStorageLimit(storage, type)).toBe(4);
});

test('attaching takes a lane from the idle pool; detaching gives it back', () => {
  const store = beltStore();
  expect(lanes(store, 'patch:Stone')).toBe(1);
  expect(store.getState().ingredients['Belt Lane'].idleCount).toBe(0);
  store.dispatch(attachBeltLane('patch:Stone', 'Belt Lane'));
  expect(lastAlert(store)).toBe('No idle Belt Lanes');
  store.dispatch(detachBeltLane('patch:Stone', 'Belt Lane'));
  expect(lanes(store, 'patch:Stone')).toBe(0);
  expect(store.getState().ingredients['Belt Lane'].idleCount).toBe(1);
});

test('where: canBus patches and active furnace sites; not Wood, Water, Power sites or empty sites', () => {
  const store = makeSite1Store();
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(setPurpose({ siteId: 2, purpose: 'power', machineType: 'Boiler' }));
  const s = store.getState();
  expect(beltTarget(s, 'patch:Stone')).toBe(true);
  expect(beltTarget(s, 'patch:Wood')).toBe(false);
  expect(beltTarget(s, 'patch:Water')).toBe(false);
  expect(beltTarget(s, 'site:1')).toBe(true);    // furnace
  expect(beltTarget(s, 'site:2')).toBe(false);   // power
  expect(beltTarget(s, 'site:3')).toBe(false);   // not set up
});

test('ACCEPTANCE: a patch with a Belt Lane attached empties its bank into the inventory at 1.875/s', () => {
  const store = beltStore();
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 3 }));
  store.dispatch(simulateTicks(10));               // 10 × 0.09375 = 0.9375: none yet
  expect(store.getState().ores.Stone.count).toBe(0);
  store.dispatch(simulateTick());                  // 1.03: the first arrives
  expect(store.getState().ores.Stone.count).toBe(1);
  store.dispatch(simulateTicks(40));
  expect(store.getState().ores.Stone.count).toBe(3);
  expect(store.getState().patches.banks.Stone).toBe(0);
});

test('lanes stack: two Belt Lanes carry twice as fast, and tiers add their own speeds', () => {
  const store = beltStore(2);
  expect(beltRate(store.getState(), 'patch:Stone')).toBe(3.75);
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 10 }));
  store.dispatch(simulateTicks(20));               // 3.75 items in one second
  expect(store.getState().ores.Stone.count).toBe(3);
  give(store, { 'Fast Belt Lane': 1 });
  store.dispatch(attachBeltLane('patch:Stone', 'Fast Belt Lane'));
  expect(beltRate(store.getState(), 'patch:Stone')).toBe(7.5);
});

test('an empty bank does not bank up speed for later', () => {
  const store = beltStore();
  store.dispatch(simulateTicks(100));
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 5 }));
  store.dispatch(simulateTicks(10));
  expect(store.getState().ores.Stone.count).toBe(0);
});

test('it only carries when the inventory has room', () => {
  const store = beltStore();
  const limit = getStorageLimit(store.getState().storage, 'Stone');
  give(store, { Stone: limit });
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 5 }));
  store.dispatch(simulateTicks(40));
  expect(store.getState().ores.Stone.count).toBe(limit);
  expect(store.getState().patches.banks.Stone).toBe(5);
});

test('a furnace site belt carries its output bank, current recipe first', () => {
  const store = makeSite1Store();
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(unlock({ itemName: 'Iron Plate' }));
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, 'Iron Plate'));
  store.dispatch(changeOutput({ siteId: 1, itemName: 'Iron Plate', amount: 2 }));
  give(store, { 'Belt Lane': 1 });
  store.dispatch(attachBeltLane('site:1', 'Belt Lane'));
  store.dispatch(simulateTicks(11));
  expect(store.getState().ingredients['Iron Plate'].count).toBe(1);
  expect(store.getState().sites.list[0].output['Iron Plate']).toBe(1);
});

test('a site with a Belt Lane attached cannot be repurposed until it is removed', () => {
  const store = makeSite1Store();
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  give(store, { 'Belt Lane': 1 });
  store.dispatch(attachBeltLane('site:1', 'Belt Lane'));
  store.dispatch(repurposeSite(1));
  expect(lastAlert(store)).toBe('Remove every machine, inserter and lane from this site first.');
  store.dispatch(detachBeltLane('site:1', 'Belt Lane'));
  store.dispatch(repurposeSite(1));
  expect(store.getState().sites.list[0].purpose).not.toBe('furnace');
});

test('attached Belt Lanes are saved (in attachments); the bus is gone', () => {
  const saved = serialize(beltStore(2).getState());
  expect(saved.attachments['patch:Stone']['Belt Lane']).toBe(2);
  expect(saved).not.toHaveProperty('bus');
  expect(saved).not.toHaveProperty('belts');
});

// ---------------------------------------------------------------------
// The v3 migration
// ---------------------------------------------------------------------

const oldBus = {
  lanes: [
    { no: 1, unlocked: true, clear: true, belt: 'Belt Lane', origin: 'patch:Stone', trip: { item: 'Stone', progress: 0.5 }, carry: 0 },
    { no: 2, unlocked: true, clear: true, belt: 'Fast Belt Lane', origin: 'site:1', trip: { item: 'Iron Plate', progress: 0.2 }, carry: 0 },
    { no: 3, unlocked: true, clear: true, belt: 'Belt Lane', origin: null, trip: null, carry: 0 },
    { no: 4, unlocked: false, clear: false, belt: null, origin: null, trip: null, carry: 0 },
  ],
};

test('migration 3: lane belts return to the idle pool and items mid-trip are delivered', () => {
  const v2 = {
    ores: { Stone: { count: 4, unlocked: true } },
    ingredients: {
      'Belt Lane': { count: 2, idleCount: 0, unlocked: true },
      'Fast Belt Lane': { count: 1, idleCount: 0, unlocked: true },
      'Iron Plate': { count: 0, unlocked: true },
    },
    bus: oldBus,
  };
  const v3 = migrations[3](v2);
  expect(v3).not.toHaveProperty('bus');
  expect(v3.ingredients['Belt Lane']).toEqual({ count: 2, idleCount: 2, unlocked: true });
  expect(v3.ingredients['Fast Belt Lane'].idleCount).toBe(1);
  expect(v3.ores.Stone.count).toBe(5);
  expect(v3.ingredients['Iron Plate'].count).toBe(1);
  expect(v2.ingredients['Belt Lane'].idleCount).toBe(0);   // pure: the old state is untouched
});

test('ACCEPTANCE: an old (v2) save loads with no lost belts', () => {
  const fresh = rootReducer(undefined, { type: '@@test/init' });
  const v2state = JSON.parse(JSON.stringify(serialize(fresh)));
  v2state.ingredients['Belt Lane'] = { ...v2state.ingredients['Belt Lane'], count: 2, idleCount: 0 };
  v2state.bus = oldBus;
  const storage = new Map([[SAVE_KEY, JSON.stringify({ saveVersion: 2, state: v2state })]]);
  const loaded = loadSave(fresh, { getItem: (k) => storage.get(k) });
  const store = makeStore(loaded);
  const s = store.getState();
  expect(s).not.toHaveProperty('bus');
  expect(s.ingredients['Belt Lane']).toMatchObject({ count: 2, idleCount: 2 });
  expect(s.ingredients['Fast Belt Lane'].idleCount).toBe(1);
  store.dispatch(simulateTick());                   // and the game still runs
});
