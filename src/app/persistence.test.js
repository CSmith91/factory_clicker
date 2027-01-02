import { makeStore, rootReducer } from './store';
import { serialize, mergeSaved, loadSave, saveGame, wipeSave, migrations, SAVE_KEY, SAVE_VERSION } from './persistence';
import { incrementOreCount } from './features/ores/oresSlice';
import { incrementBankCount, incrementPendingOutput } from './features/patches/patchesSlice';
import { addAlert } from './features/notifications/notificationsSlice';

const initialState = () => rootReducer(undefined, { type: '@@test/init' });

// A tiny in-memory stand-in for window.localStorage
const fakeStorage = () => {
  const data = {};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
    data,
  };
};

beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => console.warn.mockRestore());

test('save → load round trip restores progress', () => {
  const storage = fakeStorage();
  const store = makeStore();
  store.dispatch(incrementOreCount({ itemName: 'Stone', amount: 7 }));
  store.dispatch(incrementBankCount({ itemName: 'Wood', amount: 4 }));
  saveGame(store, storage);

  const loaded = makeStore(loadSave(initialState(), storage)).getState();
  expect(loaded.ores['Stone'].count).toBe(7);
  expect(loaded.patches.banks['Wood']).toBe(4);
});

test('saves hold state only: no definitions, no UI slices, no machine reservations', () => {
  const store = makeStore();
  store.dispatch(incrementPendingOutput({ itemName: 'Stone', amount: 1 }));
  store.dispatch(addAlert('not saved'));
  const saved = serialize(store.getState());

  expect(saved.ores['Wood'].craftTime).toBeUndefined();          // definition, lives in src/data
  expect(saved.ingredients['Gear'].cost).toBeUndefined();
  expect(saved.notifications).toBeUndefined();
  expect(saved.debug).toBeUndefined();
  expect(saved.craftQueue).toEqual({ jobs: [], nextId: 1 });          // saved since v2: jobs hold resources
  expect(saved.patches.pendingMachineOutput).toEqual({});        // would otherwise block storage forever
});

test('mergeSaved: saved values win, new default fields are filled in, dynamic keys kept', () => {
  const initial = { ores: { Stone: { count: 0, newField: 'default' } }, patches: { banks: {} } };
  const saved = { ores: { Stone: { count: 9 } }, patches: { banks: { Wood: 2 } } };
  expect(mergeSaved(initial, saved)).toEqual({
    ores: { Stone: { count: 9, newField: 'default' } },
    patches: { banks: { Wood: 2 } },
  });
});

test('a version 1 save loads: tempCount is removed, everything else kept', () => {
  const storage = fakeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({
    saveVersion: 1,
    state: {
      ores: { Stone: { count: 5, tempCount: 0, clicked: 0, unlocked: true } },
      ingredients: { Gear: { count: 3, tempCount: 2, unlocked: true } },
    },
  }));
  const loaded = loadSave(initialState(), storage);
  expect(loaded.ores['Stone'].count).toBe(5);
  expect(loaded.ingredients['Gear'].count).toBe(3);
  expect('tempCount' in loaded.ores['Stone']).toBe(false);
  expect('tempCount' in loaded.ingredients['Gear']).toBe(false);
  expect(loaded.craftQueue.jobs).toEqual([]);
});

test('no save, corrupt save, unknown format, or a save from a newer version → new game', () => {
  const storage = fakeStorage();
  expect(loadSave(initialState(), storage)).toBeUndefined();

  storage.setItem(SAVE_KEY, '{not json');
  expect(loadSave(initialState(), storage)).toBeUndefined();

  storage.setItem(SAVE_KEY, JSON.stringify({ hello: 'world' }));
  expect(loadSave(initialState(), storage)).toBeUndefined();

  storage.setItem(SAVE_KEY, JSON.stringify({ saveVersion: SAVE_VERSION + 1, state: {} }));
  expect(loadSave(initialState(), storage)).toBeUndefined();
});

// Keep this test last: wipeSave also switches saving off for the rest of the session
test('wipeSave deletes the save, reloads, and stops the close-tab save re-creating it', () => {
  const storage = fakeStorage();
  const store = makeStore();
  saveGame(store, storage);
  const reload = jest.fn();

  wipeSave(storage, reload);
  expect(storage.getItem(SAVE_KEY)).toBeNull();
  expect(reload).toHaveBeenCalled();

  saveGame(store, storage);        // e.g. the 'pagehide' save firing during the reload
  expect(storage.getItem(SAVE_KEY)).toBeNull();
});

test('unlocks added to finished research reach old saves on load (Pipe Lane, 8.5), but stacking effects are not repeated', () => {
  const storage = fakeStorage();
  const store = makeStore();
  // An old save: "Pump water" and "Wooden Crates" researched before Pipe Lane existed in its effects
  store.dispatch({ type: 'unlockables/unlockItem', payload: 'water' });
  store.dispatch({ type: 'unlockables/unlockItem', payload: 'storage1' });
  // Written directly: an earlier test's wipeSave turns saveGame off for this file
  const state = serialize(store.getState());
  expect(state.ingredients['Pipe Lane'].unlocked).toBe(false);
  storage.setItem(SAVE_KEY, JSON.stringify({ saveVersion: SAVE_VERSION, savedAt: 0, state }));

  const loaded = loadSave(initialState(), storage);
  expect(loaded.ingredients['Pipe Lane'].unlocked).toBe(true);
  expect(loaded.ingredients['Offshore Pump'].unlocked).toBe(true);
  expect(loaded.ores['Water'].unlocked).toBe(true);
  expect(loaded.storage).toEqual(store.getState().storage);   // addStorage is not applied again
});

test('migration v4 moves the renamed automation research (and its lab progress) to automation1', () => {
  const v3 = {
    unlockables: { labs: { isVisible: true, unlocked: true }, automation: { isVisible: true, unlocked: false } },
    labResearch: { active: 'automation', unitsDone: { automation: 4 } },
    sites: { list: [{ id: 1, purpose: 'lab', cycle: { work: 50, research: 'automation' } }, { id: 2, cycle: null }] },
  };
  const v4 = migrations[4](v3);
  expect(v4.unlockables).toEqual({ labs: { isVisible: true, unlocked: true }, automation1: { isVisible: true, unlocked: false } });
  expect(v4.labResearch).toEqual({ active: 'automation1', unitsDone: { automation1: 4 } });
  expect(v4.sites.list[0].cycle).toEqual({ work: 50, research: 'automation1' });
  expect(v4.sites.list[1].cycle).toBe(null);
  expect(migrations[4]({ game: {} })).toEqual({ game: {} });   // older saves without labs pass through
});

test('migration v6 (UK spelling, D54): Light Armor becomes Light Armour, and the slot field armour', () => {
  const v5 = {
    ingredients: { 'Light Armor': { count: 1, unlocked: true, idleCount: 0 }, Pistol: { count: 1 } },
    player: { health: 250, armor: 'Light Armor', weapon: 'Pistol' },
    craftQueue: { craftQueue: [{ id: 1, product: 'Light Armor', steps: [{ item: 'Light Armor', crafts: 1 }] }] },
  };
  const v6 = migrations[6](v5);
  expect(v6.ingredients).toEqual({ 'Light Armour': { count: 1, unlocked: true, idleCount: 0 }, Pistol: { count: 1 } });
  expect(v6.player).toEqual({ health: 250, armour: 'Light Armour', weapon: 'Pistol' });
  expect(v6.craftQueue.craftQueue[0]).toMatchObject({ product: 'Light Armour', steps: [{ item: 'Light Armour' }] });
  expect(migrations[6]({ game: {} })).toEqual({ game: {} });
});
