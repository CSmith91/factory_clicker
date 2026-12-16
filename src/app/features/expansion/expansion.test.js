// Base expansion (stage 8.9, Q8.16): Radar, finding rows, lanes per row, lane-cap research.
import { makeStore, rootReducer } from '../../store';
import { simulateTick, simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { getStorageLimit, selectPipeLanesNeeded, selectPoleLanesNeeded, selectBeltLanesNeeded, siteRow } from '../../selectors';
import { setPurpose, changeOutput } from '../sites/sitesSlice';
import { unlockItem } from '../research/researchSlice';
import { applyResearch } from '../research/researchThunks';
import { attachBeltLane, beltRate } from '../belts/beltsThunks';
import { attachPoleLane } from '../attachments/attachmentsThunks';
import { isPowered } from '../power/consumers';
import { findRow, nextRowCost } from './expansionThunks';
import { treesForSite } from '../../../data/sites';

const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;
const visible = (store, key) => store.getState().unlockables[key].isVisible;

const useAllSites = (store) => {
  for (const id of [1, 2, 3]) store.dispatch(setPurpose({ siteId: id, purpose: 'furnace', machineType: 'Stone Furnace' }));
};

// Radar researched, with `radars` in the inventory.
const expansionStore = (radars = 0) => {
  const store = makeStore();
  store.dispatch(unlockItem('radar'));
  give(store, { Radar: radars });
  return store;
};

test('the Radar research appears only once every site is active', () => {
  const store = makeStore();
  store.dispatch(setPurpose({ siteId: 1, purpose: 'furnace', machineType: 'Stone Furnace' }));
  store.dispatch(simulateTick());
  expect(visible(store, 'radar')).toBe(false);
  useAllSites(store);
  store.dispatch(simulateTick());
  expect(visible(store, 'radar')).toBe(true);
  give(store, { 'Electronic Circuit': 50 });
  store.dispatch(applyResearch('radar'));
  expect(store.getState().ingredients.Radar.unlocked).toBe(true);
});

test('finding a row costs 5, 10, 20 Radars and adds 3 tree-covered sites', () => {
  const store = expansionStore(35);
  expect(nextRowCost(store.getState())).toBe(5);
  store.dispatch(findRow());
  let sites = store.getState().sites.list;
  expect(sites.map(s => s.id)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(sites.slice(3).every(s => s.status === 'blocked')).toBe(true);
  expect(treesForSite(4)).toBe(145);
  expect(store.getState().ingredients.Radar.count).toBe(30);
  expect(nextRowCost(store.getState())).toBe(10);
  store.dispatch(findRow());
  expect(nextRowCost(store.getState())).toBe(20);
  expect(store.getState().ingredients.Radar.count).toBe(20);
  store.dispatch(findRow());                       // 20 owned, 20 needed
  expect(store.getState().sites.list).toHaveLength(12);
});

test('finding a row needs the research and enough Radars', () => {
  const store = makeStore();
  give(store, { Radar: 5 });
  store.dispatch(findRow());
  expect(store.getState().sites.list).toHaveLength(3);   // no Radar research yet
  const poor = expansionStore(4);
  poor.dispatch(findRow());
  expect(poor.getState().sites.list).toHaveLength(3);
  expect(lastAlert(poor)).toBe('Finding a new row needs 5 Radars.');
});

test('per site distance: row r needs r Pipe, Pole and Belt Lanes; patches are row 1', () => {
  const s = expansionStore().getState();
  expect([siteRow(3), siteRow(4), siteRow(7)]).toEqual([1, 2, 3]);
  expect(selectPipeLanesNeeded(s, 2)).toBe(1);
  expect(selectPipeLanesNeeded(s, 5)).toBe(2);
  expect(selectPoleLanesNeeded(s, 'site:6')).toBe(2);
  expect(selectPoleLanesNeeded(s, 'patch:Stone')).toBe(1);
  expect(selectBeltLanesNeeded(s, 'site:4')).toBe(2);
  expect(selectBeltLanesNeeded(s, 'patch:Stone')).toBe(1);
});

test('ACCEPTANCE: a row-2 site needs 2 Belt Lanes before it carries, then each adds speed', () => {
  const store = expansionStore(5);
  store.dispatch(findRow());
  store.dispatch(setPurpose({ siteId: 4, purpose: 'furnace', machineType: 'Stone Furnace' }));
  store.dispatch(changeOutput({ siteId: 4, itemName: 'Brick', amount: 10 }));
  give(store, { 'Belt Lane': 3 });
  store.dispatch(attachBeltLane('site:4', 'Belt Lane'));
  expect(beltRate(store.getState(), 'site:4')).toBe(0);          // 1 of 2: "needs 1 more"
  store.dispatch(simulateTicks(40));
  expect(store.getState().ingredients.Brick.count).toBe(0);
  store.dispatch(attachBeltLane('site:4', 'Belt Lane'));
  expect(beltRate(store.getState(), 'site:4')).toBe(3.75);        // connected: 2 × 1.875
  store.dispatch(simulateTicks(20));
  expect(store.getState().ingredients.Brick.count).toBe(3);
  store.dispatch(attachBeltLane('site:4', 'Belt Lane'));
  expect(beltRate(store.getState(), 'site:4')).toBe(5.625);       // a third adds speed
});

test('a row-2 site needs 2 Pole Lanes to be powered', () => {
  const store = expansionStore(5);
  store.dispatch(findRow());
  store.dispatch(setPurpose({ siteId: 4, purpose: 'furnace', machineType: 'Stone Furnace' }));
  give(store, { 'Pole Lane': 2 });
  store.dispatch(attachPoleLane('site:4'));
  expect(isPowered(store.getState(), 'site:4')).toBe(false);
  store.dispatch(attachPoleLane('site:4'));
  expect(isPowered(store.getState(), 'site:4')).toBe(true);
});

test('lane-cap research: lanes1 appears at a cap and doubles every lane type; lanes2 follows', () => {
  const store = makeStore();
  const cap = (name) => getStorageLimit(store.getState().storage, name);
  expect(cap('Pipe Lane')).toBe(4);
  give(store, { 'Pole Lane': 3 });
  store.dispatch(simulateTick());
  expect(visible(store, 'lanes1')).toBe(false);
  give(store, { 'Pole Lane': 1 });                 // 4 of 4
  store.dispatch(simulateTick());
  expect(visible(store, 'lanes1')).toBe(true);
  expect(visible(store, 'lanes2')).toBe(false);    // needs lanes1 done first
  give(store, { Brick: 100 });
  store.dispatch(applyResearch('lanes1'));
  for (const name of ['Belt Lane', 'Fast Belt Lane', 'Express Belt Lane', 'Pipe Lane', 'Pole Lane']) expect(cap(name)).toBe(8);
  store.dispatch(simulateTick());
  expect(visible(store, 'lanes2')).toBe(false);    // 4 of 8: not at the cap any more
  give(store, { 'Belt Lane': 8 });
  store.dispatch(simulateTick());
  expect(visible(store, 'lanes2')).toBe(true);
  give(store, { Brick: 500 });
  store.dispatch(applyResearch('lanes2'));
  expect(cap('Pole Lane')).toBe(16);
});

test('found rows and the lane cap survive save and reload; old saves get a cap multiplier of 1', () => {
  const store = expansionStore(5);
  store.dispatch(findRow());
  give(store, { Brick: 100 });
  store.dispatch(unlockItem('lanes1'));
  const fresh = rootReducer(undefined, { type: '@@test/init' });
  const reloaded = makeStore(mergeSaved(fresh, JSON.parse(JSON.stringify(serialize(store.getState())))));
  expect(reloaded.getState().sites.list).toHaveLength(6);
  const old = JSON.parse(JSON.stringify(serialize(fresh)));
  delete old.storage.Lanes;
  expect(makeStore(mergeSaved(fresh, old)).getState().storage.Lanes).toBe(1);
});
