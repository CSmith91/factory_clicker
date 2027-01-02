// Inserter bands (D55): each place may hold INSERTERS_PER_UNIT_PER_BAND inserters of each band
// per unit they feed (furnace, assembler, lab, boiler, burner drill, Gun Turret).
import { makeStore } from '../../store';
import { makeSite1Store } from '../../../testUtils';
import { changeInventory } from '../../inventory';
import { unlock } from '../ingredients/ingredientsSlice';
import { unlockItem } from '../research/researchSlice';
import { chooseMachineType, chooseRecipe, addMachineToSite, removeMachineFromSite, choosePower, addEngineToSite } from '../sites/sitesThunks';
import { addDrill } from '../drills/drillsThunks';
import { addDefence } from '../defences/defencesThunks';
import { repeatAction } from '../../repeatAction';
import { addInserter, removeInserter, inserterGroup, bandOf, bandCount, INSERTER_BANDS } from './insertersThunks';
import { siteKey, patchKey, fedUnits, inserterCap } from './locations';
import { INSERTERS_PER_UNIT_PER_BAND } from '../../../data/sites';

const SITE = siteKey(1);
const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);
const placed = (store, type, loc = SITE) => inserterGroup(store.getState(), loc, type).count;

// Site 1 with n Stone Furnaces on Iron Plate, and some inserters in the inventory.
const furnaceSite = (furnaces, inserters = {}) => {
  const store = makeSite1Store();
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(unlock({ itemName: 'Iron Plate' }));
  give(store, { 'Stone Furnace': furnaces, ...inserters });
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, 'Iron Plate'));
  for (let i = 0; i < furnaces; i++) store.dispatch(addMachineToSite(1));
  return store;
};

test('the bands, as the user set them (D55)', () => {
  expect(INSERTERS_PER_UNIT_PER_BAND).toBe(2);
  expect(['Burner Inserter', 'Inserter', 'Fast Inserter', 'Stack Inserter'].map(bandOf)).toEqual([1, 1, 1, 1]);
  expect(bandOf('Long Inserter')).toBe(2);
  expect(['Filter Inserter', 'Stack Filter Inserter'].map(bandOf)).toEqual([3, 3]);
  expect(INSERTER_BANDS).toEqual([1, 2, 3]);
});

describe('the cap counts only the units inserters feed', () => {
  test('a furnace site: 3 furnaces hold 6 in every band', () => {
    const store = furnaceSite(3);
    expect(fedUnits(store.getState(), SITE)).toBe(3);
    expect(inserterCap(store.getState(), SITE)).toBe(6);
  });

  test('a Power site counts its Boilers, not its Steam Engines', () => {
    const store = makeSite1Store();
    store.dispatch(unlockItem('boiler'));
    ['Boiler', 'Steam Engine'].forEach(itemName => store.dispatch(unlock({ itemName })));
    give(store, { Boiler: 2, 'Steam Engine': 3 });
    store.dispatch(choosePower(1));
    store.dispatch(addMachineToSite(1));
    store.dispatch(addMachineToSite(1));
    for (let i = 0; i < 3; i++) store.dispatch(addEngineToSite(1));
    expect(inserterCap(store.getState(), SITE)).toBe(4);
  });

  test('a patch counts its Burner Drills, not its Electric Drills', () => {
    const store = makeStore();
    give(store, { 'Burner Drill': 1, 'Electric Drill': 1 });
    store.dispatch(addDrill('Stone', 'Burner Drill'));
    store.dispatch(addDrill('Stone', 'Electric Drill'));
    expect(inserterCap(store.getState(), patchKey('Stone'))).toBe(2);
  });

  test('Gun Turrets count wherever they stand, even on a patch with nothing else to feed', () => {
    const store = makeStore();
    give(store, { 'Gun Turret': 2 });
    store.dispatch(addDefence(patchKey('Stone'), 'Gun Turret'));
    store.dispatch(addDefence(patchKey('Stone'), 'Gun Turret'));
    expect(inserterCap(store.getState(), patchKey('Stone'))).toBe(4);
  });

  test('an empty place holds none', () => {
    expect(inserterCap(makeStore().getState(), patchKey('Stone'))).toBe(0);
  });
});

test('at the cap, adding is refused with the reason; the other bands are independent', () => {
  const store = furnaceSite(1, { Inserter: 3, 'Long Inserter': 3, 'Filter Inserter': 1 });
  store.dispatch(addInserter(SITE, 'Inserter'));
  store.dispatch(addInserter(SITE, 'Inserter'));
  store.dispatch(addInserter(SITE, 'Inserter'));
  expect(placed(store, 'Inserter')).toBe(2);
  expect(store.getState().ingredients.Inserter.idleCount).toBe(1);   // the refused one stays idle
  expect(alerts(store)).toContain('Site #1 has room for 2 band-1 inserters (2 per fed unit).');

  store.dispatch(addInserter(SITE, 'Long Inserter'));               // band 2 still has room
  store.dispatch(addInserter(SITE, 'Filter Inserter'));             // and band 3
  expect([placed(store, 'Long Inserter'), placed(store, 'Filter Inserter')]).toEqual([1, 1]);
  expect([1, 2, 3].map(band => bandCount(store.getState(), SITE, band))).toEqual([2, 1, 1]);
});

test('types in one band share its cap', () => {
  const store = furnaceSite(1, { 'Burner Inserter': 1, Inserter: 2 });
  store.dispatch(addInserter(SITE, 'Burner Inserter'));
  store.dispatch(addInserter(SITE, 'Inserter'));
  store.dispatch(addInserter(SITE, 'Inserter'));
  expect([placed(store, 'Burner Inserter'), placed(store, 'Inserter')]).toEqual([1, 1]);
});

test('a place over its cap keeps its inserters and only refuses more', () => {
  const store = furnaceSite(2, { Inserter: 5 });
  for (let i = 0; i < 4; i++) store.dispatch(addInserter(SITE, 'Inserter'));
  store.dispatch(removeMachineFromSite(1));                           // cap 4 → 2
  expect(placed(store, 'Inserter')).toBe(4);
  store.dispatch(addInserter(SITE, 'Inserter'));
  expect(placed(store, 'Inserter')).toBe(4);
  store.dispatch(removeInserter(SITE, 'Inserter'));                   // 3 is still over 2
  store.dispatch(addInserter(SITE, 'Inserter'));
  expect(placed(store, 'Inserter')).toBe(3);
});

test('a bulk add stops at the cap, without an alert per click', () => {
  const store = furnaceSite(1, { Inserter: 10 });
  const done = store.dispatch(repeatAction(() => addInserter(SITE, 'Inserter'), 10));
  expect(done).toBe(2);
  expect(placed(store, 'Inserter')).toBe(2);
  // repeatAction voices only the first click's alerts; the refusal here is the third click
  expect(alerts(store).filter(a => a.includes('has room for'))).toHaveLength(0);
});
