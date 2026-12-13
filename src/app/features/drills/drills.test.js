// Drills on ore patches (Phase 7a). Rules: old MachineOnSite (drill half), D18, D19.
import { makeStore, rootReducer } from '../../store';
import { simulateTick, simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { startMining } from '../patches/patchesThunks';
import { incrementBankCount } from '../patches/patchesSlice';
import { decrementPatchSize } from '../ores/oresSlice';
import { multiplyMineTime } from '../modifiers/modifiersSlice';
import { addDrill, removeDrill, loadDrill, drillGroup, drillCap, drillStatus } from './drillsThunks';

const BD = 'Burner Drill';
const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;
const drills = (store, ore, type = BD) => drillGroup(store.getState(), ore, type);

// n Burner Drills on a patch, with `wood` Wood loaded.
const drillStore = (ore, n = 1, wood = 0) => {
  const store = makeStore();
  give(store, { [BD]: n, Wood: wood });
  for (let i = 0; i < n; i++) store.dispatch(addDrill(ore, BD));
  for (let i = 0; i < wood; i++) store.dispatch(loadDrill(ore, BD, 'Wood'));
  return store;
};

test('one Burner Drill mines Stone in 4 s (80 ticks), burning 0.5 Wood, into the patch bank', () => {
  const store = drillStore('Stone', 1, 1);
  store.dispatch(simulateTick());                                  // cycle starts, 0.5 Wood burnt
  expect(drills(store, 'Stone')).toMatchObject({ fuel: { Wood: 0.5 }, cycle: { work: 0 } });
  store.dispatch(simulateTicks(79));
  expect(store.getState().patches.banks.Stone).toBeUndefined();
  store.dispatch(simulateTick());                                  // tick 81: 80 work done
  const s = store.getState();
  expect(s.patches.banks.Stone).toBe(1);
  expect(s.ores.Stone.patch.size).toBe(119999);
  expect(drills(store, 'Stone').fuel.Wood).toBe(0);                // the next cycle took the rest
});

test('two drills mine twice as fast; pick2 halves the time, as in the old game', () => {
  const store = drillStore('Iron Ore', 2, 2);
  store.dispatch(multiplyMineTime({ 'Iron Ore': 0.5 }));
  store.dispatch(simulateTicks(1 + 20));                           // 0.5 s ÷ 0.25 = 2 s = 40 work, 2 per tick
  expect(store.getState().patches.banks['Iron Ore']).toBe(1);
});

test('a Burner Drill on Coal with no fuel feeds itself from the patch', () => {
  const store = drillStore('Coal', 1, 0);
  store.dispatch(simulateTick());
  expect(drills(store, 'Coal').cycle).toEqual({ work: 0, selfFeed: true });
  store.dispatch(simulateTicks(80));
  const s = store.getState();
  expect(s.patches.banks.Coal).toBeUndefined();                    // went into its own fuel, not the bank
  expect(s.ores.Coal.patch.size).toBe(344999);
  expect(drills(store, 'Coal').fuel.Coal).toBe(0.75);              // and the next cycle burns 0.25 of it
  expect(drills(store, 'Coal').cycle.selfFeed).toBe(false);
});

test('without fuel (and not on Coal) a Burner Drill does nothing and glows fuelReq', () => {
  const store = drillStore('Stone', 1, 0);
  store.dispatch(simulateTicks(100));
  expect(drills(store, 'Stone').cycle).toBeNull();
  expect(drillStatus(store.getState(), 'Stone', BD)).toBe('fuelReq');
});

describe('drill cap: floor(patch remaining ÷ 1000) (D19)', () => {
  test('Stone starts with room for 120 drills', () => {
    expect(drillCap(makeStore().getState(), 'Stone')).toBe(120);
  });

  test('no drill can be added above the cap, but placed drills stay when the patch shrinks', () => {
    const store = drillStore('Stone', 2, 0);
    store.dispatch(decrementPatchSize({ itemName: 'Stone', amount: 120000 - 1500 }));   // cap is now 1
    expect(drills(store, 'Stone').machines).toBe(2);                 // both stay
    store.dispatch(removeDrill('Stone', BD));
    store.dispatch(addDrill('Stone', BD));                            // back to 1: can't re-add
    expect(drills(store, 'Stone').machines).toBe(1);
    expect(lastAlert(store)).toBe('The Stone patch can only hold 1 drills (1 per 1,000 ore left).');
  });
});

test('an empty patch stops its drills', () => {
  const store = drillStore('Stone', 1, 2);
  store.dispatch(decrementPatchSize({ itemName: 'Stone', amount: 120000 }));
  store.dispatch(simulateTicks(10));
  expect(drills(store, 'Stone').cycle).toBeNull();
  expect(drillStatus(store.getState(), 'Stone', BD)).toBe('inputReq');
});

test('a full bank stops drills, and drills reserve bank space against hand-mining', () => {
  const store = drillStore('Stone', 1, 2);
  store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 29 }));   // Ores storage starts at 30
  store.dispatch(simulateTick());                                   // the drill reserves the 30th space
  expect(drills(store, 'Stone').cycle).not.toBeNull();
  store.dispatch(startMining('Stone'));
  expect(store.getState().patches.mining.Stone).toBeUndefined();    // no room left for a hand-mine
  store.dispatch(simulateTicks(80));
  expect(store.getState().patches.banks.Stone).toBe(30);
  expect(drillStatus(store.getState(), 'Stone', BD)).toBe('outputFull');
});

test('removing a drill loses its cycle and refunds fuel over the new limit, whole items only (D18)', () => {
  const store = drillStore('Stone', 2, 15);
  store.dispatch(simulateTick());                                   // burns 0.5 → 14.5 Wood
  store.dispatch(removeDrill('Stone', BD));                         // limit 20 → 10
  expect(drills(store, 'Stone')).toMatchObject({ machines: 1, cycle: null, fuel: { Wood: 10 } });
  expect(store.getState().ores.Wood.count).toBe(4);                  // 4.5 over: 4 back, 0.5 lost
  expect(store.getState().ingredients[BD].idleCount).toBe(1);
});

test('no idle drill, no placement', () => {
  const store = makeStore();
  store.dispatch(addDrill('Stone', BD));
  expect(lastAlert(store)).toBe('No idle Burner Drills');
});

test('drills survive save and reload, mid-cycle', () => {
  const store = drillStore('Stone', 1, 1);
  store.dispatch(simulateTicks(30));
  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  const reloaded = makeStore(mergeSaved(rootReducer(undefined, { type: '@@test/init' }), saved));
  expect(reloaded.getState().drills).toEqual(store.getState().drills);
});
