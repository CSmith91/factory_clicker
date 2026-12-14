// The belt bus (Phase 7c). Rules: old Bus.jsx / OldApp lanes, D19.
import { makeStore, rootReducer } from '../../store';
import { simulateTick, simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { makeSite1Store } from '../../../testUtils';
import { getStorageLimit } from '../../selectors';
import { incrementBankCount } from '../patches/patchesSlice';
import { unlock } from '../ingredients/ingredientsSlice';
import { chooseMachineType, chooseRecipe } from '../sites/sitesThunks';
import { changeOutput } from '../sites/sitesSlice';
import { clearLane, placeBelt, removeBelt, setOrigin, originList } from './busThunks';

const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const lane = (store, no) => store.getState().bus.lanes.find(l => l.no === no);
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;

// Lane 1 cleared, with a Belt Lane on it, taking from `origin`.
const beltStore = (origin = 'patch:Stone') => {
  const store = makeSite1Store();
  give(store, { Stone: 20, 'Belt Lane': 1 });
  store.dispatch(clearLane(1));
  changeInventory(store.dispatch, 'Wood', -30);   // drop the clearing gain so counts start at 0
  store.dispatch(placeBelt(1, 'Belt Lane'));
  store.dispatch(setOrigin(1, origin));
  return store;
};

test('8 lanes: 1–2 can be cleared, 3–8 are locked (D19, OQ4)', () => {
  const lanes = makeStore().getState().bus.lanes;
  expect(lanes.map(l => l.unlocked)).toEqual([true, true, false, false, false, false, false, false]);
  expect(lanes.every(l => !l.clear)).toBe(true);
});

test('clearing costs the old amounts, gives +30 Wood (counted as harvested), in lane order', () => {
  const store = makeStore();
  give(store, { Stone: 45 });
  store.dispatch(clearLane(2));                       // lane 1 first
  expect(lane(store, 2).clear).toBe(false);
  store.dispatch(clearLane(1));                       // Stone 20
  store.dispatch(clearLane(2));                       // Stone 25
  const s = store.getState();
  expect(lane(store, 1).clear && lane(store, 2).clear).toBe(true);
  expect(s.ores.Stone.count).toBe(0);
  expect(s.ores.Wood.count).toBe(60);
  expect(s.ores.Wood.harvested).toBe(60);
});

test('clearing needs the cost', () => {
  const store = makeStore();
  store.dispatch(clearLane(1));
  expect(lane(store, 1).clear).toBe(false);
  expect(lastAlert(store)).toBe('Not enough resources to clear this lane.');
});

test('at most 4 Belt Lanes of each tier can be owned (old networks.max)', () => {
  expect(getStorageLimit(makeStore().getState().storage, 'Belt Lane')).toBe(4);
});

test('a belt goes on a cleared lane from the idle pool', () => {
  const store = makeStore();
  give(store, { Stone: 20 });
  store.dispatch(clearLane(1));
  store.dispatch(placeBelt(1, 'Belt Lane'));
  expect(lastAlert(store)).toBe('No idle Belt Lanes');
  give(store, { 'Belt Lane': 1 });
  expect(store.getState().ingredients['Belt Lane']).toMatchObject({ count: 1, idleCount: 1 });
  store.dispatch(placeBelt(1, 'Belt Lane'));
  expect(lane(store, 1).belt).toBe('Belt Lane');
  expect(store.getState().ingredients['Belt Lane'].idleCount).toBe(0);
});

test('a yellow lane carries 1.875 items per second from its patch bank to the inventory', () => {
  const store = beltStore('patch:Stone');
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 30 }));
  store.dispatch(simulateTick());                     // picks up the first Stone
  expect(lane(store, 1).trip).toEqual({ item: 'Stone', progress: 0 });
  expect(store.getState().patches.banks.Stone).toBe(29);
  store.dispatch(simulateTicks(10));
  expect(store.getState().ores.Stone.count).toBe(0);  // 10 × 0.09375 = 0.94: not there yet
  store.dispatch(simulateTick());
  expect(store.getState().ores.Stone.count).toBe(1);  // 0.533 s per item
  store.dispatch(simulateTicks(320 - 11));            // 30 items need exactly 320 ticks of travel (16 s)
  expect(store.getState().ores.Stone.count).toBe(30);
  expect(store.getState().patches.banks.Stone).toBe(0);
});

test('it only picks up when the inventory will have room', () => {
  const store = beltStore('patch:Stone');
  give(store, { Stone: 30 });                          // Ores storage starts at 30
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 5 }));
  store.dispatch(simulateTicks(20));
  expect(lane(store, 1).trip).toBeNull();
  expect(store.getState().patches.banks.Stone).toBe(5);
});

test('a lane can take from a furnace site output bank', () => {
  const store = beltStore('site:1');
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(unlock({ itemName: 'Iron Plate' }));
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, 'Iron Plate'));
  store.dispatch(changeOutput({ siteId: 1, itemName: 'Iron Plate', amount: 2 }));
  expect(originList(store.getState()).map(o => o.key)).toContain('site:1');
  store.dispatch(simulateTicks(1 + 11));
  expect(store.getState().ingredients['Iron Plate'].count).toBe(1);
  expect(store.getState().sites.list[0].output['Iron Plate']).toBe(0);   // the second is on the belt
});

test('several lanes may share one origin', () => {
  const store = beltStore('patch:Stone');
  give(store, { Stone: 25, 'Belt Lane': 1 });
  store.dispatch(clearLane(2));
  changeInventory(store.dispatch, 'Wood', -30);
  changeInventory(store.dispatch, 'Stone', -store.getState().ores.Stone.count);
  store.dispatch(placeBelt(2, 'Belt Lane'));
  store.dispatch(setOrigin(2, 'patch:Stone'));
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 10 }));
  store.dispatch(simulateTicks(1 + 11));
  expect(store.getState().ores.Stone.count).toBe(2);
});

test('re-routing keeps the item already on the belt (D19)', () => {
  const store = beltStore('patch:Stone');
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 1 }));
  store.dispatch(simulateTick());
  store.dispatch(setOrigin(1, 'patch:Iron Ore'));
  expect(lane(store, 1).trip.item).toBe('Stone');
  store.dispatch(simulateTicks(11));
  expect(store.getState().ores.Stone.count).toBe(1);
});

test('removing the belt delivers the item on it at once and returns the belt to idle', () => {
  const store = beltStore('patch:Stone');
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 1 }));
  store.dispatch(simulateTick());
  store.dispatch(removeBelt(1));
  expect(store.getState().ores.Stone.count).toBe(1);
  expect(lane(store, 1)).toMatchObject({ belt: null, trip: null });
  expect(store.getState().ingredients['Belt Lane'].idleCount).toBe(1);
});

test('the bus survives save and reload, mid-trip', () => {
  const store = beltStore('patch:Stone');
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 3 }));
  store.dispatch(simulateTicks(5));
  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  const reloaded = makeStore(mergeSaved(rootReducer(undefined, { type: '@@test/init' }), saved));
  expect(reloaded.getState().bus).toEqual(store.getState().bus);
});
