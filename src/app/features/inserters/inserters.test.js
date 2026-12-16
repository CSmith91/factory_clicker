// Inserters (Phase 7b). Rules: old InserterOnSite, D5, D19.
import { makeStore } from '../../store';
import { makeSite1Store, electrify } from '../../../testUtils';
import { simulateTick, simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { unlock } from '../ingredients/ingredientsSlice';
import { chooseMachineType, chooseRecipe, addMachineToSite, removeMachineFromSite, repurposeSite, loadSite } from '../sites/sitesThunks';
import { addDrill } from '../drills/drillsThunks';
import { addInserter, removeInserter, inserterGroup, swingWork } from './insertersThunks';
import { siteKey, patchKey } from './locations';

const BI = 'Burner Inserter';
const SITE = siteKey(1);
const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const count = (store, name) => (store.getState().ores[name] ?? store.getState().ingredients[name]).count;
const site1 = (store) => store.getState().sites.list[0];
const ins = (store, loc = SITE, type = BI) => inserterGroup(store.getState(), loc, type);

// Site 1: n Stone Furnaces on Iron Plate, plus k inserters of a type.
const fedSite = ({ furnaces = 1, inserters = 1, type = BI } = {}) => {
  const store = makeSite1Store();
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(unlock({ itemName: 'Iron Plate' }));
  give(store, { 'Stone Furnace': furnaces, [type]: inserters });
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, 'Iron Plate'));
  for (let i = 0; i < furnaces; i++) store.dispatch(addMachineToSite(1));
  for (let i = 0; i < inserters; i++) store.dispatch(addInserter(SITE, type));
  if (type !== BI) electrify(store, SITE);   // electric inserters need power since stage 8.7
  return store;
};

test('swing times copy the old game: 1 ÷ machineSpeed seconds', () => {
  expect(swingWork(BI)).toBe(34);          // 1 / 0.6 = 1.67 s → 34 ticks
  expect(swingWork('Inserter')).toBe(25);  // 1 / 0.83 = 1.2 s → 25 ticks
});

test('a Burner Inserter with no fuel first takes one into itself, then feeds input', () => {
  const store = fedSite();
  give(store, { Wood: 1, 'Iron Ore': 1 });
  store.dispatch(simulateTick());
  expect(ins(store).swing).toMatchObject({ target: 'self', item: 'Wood', amount: 1 });
  expect(count(store, 'Wood')).toBe(0);                     // in its hand now

  store.dispatch(simulateTicks(34));                       // refuelled, and the next swing starts at once
  expect(ins(store).fuel.Wood).toBe(1);
  expect(ins(store).swing).toMatchObject({ target: 'input', item: 'Iron Ore' });

  store.dispatch(simulateTicks(34));
  expect(site1(store).input + (site1(store).cycle ? 1 : 0)).toBe(1);   // delivered (the furnace may have started on it)
  expect(ins(store).fuel.Wood).toBe(0.965);                // 7 ÷ (2 × 100) per delivery
});

test('input first; with the input full or none in the inventory, it feeds fuel', () => {
  const store = fedSite({ type: 'Inserter' });               // electric: no fuel, but powered (stage 8.7)
  give(store, { Wood: 1 });
  store.dispatch(simulateTick());
  expect(ins(store, SITE, 'Inserter').swing).toMatchObject({ target: 'fuel', item: 'Wood' });   // no ore: fuel instead
  store.dispatch(simulateTicks(25));
  expect(site1(store).fuel.Wood).toBe(1);
});

test('fuel prefers what the machines already hold most of (old getActiveFuel)', () => {
  const store = fedSite({ type: 'Inserter' });
  give(store, { Coal: 2, Wood: 2 });
  // hand-load 1 Coal so Coal is the "active" fuel
  store.dispatch(loadSite(1, 'Coal'));
  store.dispatch(simulateTick());
  expect(ins(store, SITE, 'Inserter').swing.item).toBe('Coal');
});

test('two inserters of a type swing twice as fast', () => {
  const store = fedSite({ type: 'Inserter', inserters: 2 });
  give(store, { 'Iron Ore': 5 });
  store.dispatch(simulateTick());
  store.dispatch(simulateTicks(13));                       // 25 work at 2 per tick → 13 ticks
  expect(site1(store).input).toBe(1);
});

test('an inserter does nothing at a site with no machines', () => {
  const store = fedSite({ type: 'Inserter' });
  store.dispatch(removeMachineFromSite(1));
  give(store, { 'Iron Ore': 5 });
  store.dispatch(simulateTicks(5));
  expect(ins(store, SITE, 'Inserter').swing).toBeNull();
  expect(count(store, 'Iron Ore')).toBe(5);
});

test('patch inserters feed burner drill fuel', () => {
  const store = makeStore();
  give(store, { 'Burner Drill': 1, Inserter: 1, Coal: 3 });
  store.dispatch(addDrill('Stone', 'Burner Drill'));
  store.dispatch(addInserter(patchKey('Stone'), 'Inserter'));
  electrify(store, patchKey('Stone'));
  store.dispatch(simulateTicks(1 + 25));
  expect(store.getState().drills.Stone['Burner Drill'].fuel.Coal).toBeGreaterThan(0);
});

test('removing: the item in hand returns; the last one refunds whole fuel items (Q7.2)', () => {
  const store = fedSite();
  give(store, { Wood: 2, 'Iron Ore': 1 });
  store.dispatch(simulateTicks(1 + 34 + 34));               // self-fuel, then one delivery: 0.965 Wood left
  give(store, { 'Iron Ore': 1 });
  store.dispatch(simulateTick());                           // picks up the next ore (or fuel)
  const inHand = ins(store).swing;
  const before = count(store, inHand.item);
  store.dispatch(removeInserter(SITE, BI));
  expect(count(store, inHand.item)).toBe(before + inHand.amount);   // back in the inventory
  expect(ins(store)).toMatchObject({ count: 0, swing: null });
  expect(ins(store).fuel.Wood).toBe(0);                     // 0.965 → refunds 0 whole items; fraction lost
  expect(store.getState().ingredients[BI].idleCount).toBe(1);
});

test('a site with inserters attached cannot be repurposed (D8)', () => {
  const store = fedSite();
  store.dispatch(removeMachineFromSite(1));
  store.dispatch(repurposeSite(1));
  expect(site1(store).status).toBe('active');
  store.dispatch(removeInserter(SITE, BI));
  store.dispatch(repurposeSite(1));
  expect(site1(store).status).toBe('empty');
});

describe('D21: fuel first, best fuel, single slot, fill to 20%', () => {
  const electric = () => fedSite({ type: 'Inserter' });     // no own fuel, so only the D21 choice is tested
  const swing = (store) => ins(store, SITE, 'Inserter').swing;

  test('fuel comes before input', () => {
    const store = electric();
    give(store, { Coal: 5, 'Iron Ore': 5 });
    store.dispatch(simulateTick());
    expect(swing(store)).toMatchObject({ target: 'fuel', item: 'Coal' });
  });

  test('an empty slot gets the best fuel (Coal), not Wood', () => {
    const store = electric();
    give(store, { Wood: 5, Coal: 5 });
    store.dispatch(simulateTick());
    expect(swing(store).item).toBe('Coal');
  });

  test('with no Coal in the inventory it falls back to Wood', () => {
    const store = electric();
    give(store, { Wood: 5 });
    store.dispatch(simulateTick());
    expect(swing(store).item).toBe('Wood');
  });

  test('a slot holding Wood is only topped up with Wood, never a second fuel', () => {
    const store = electric();
    give(store, { Wood: 1, Coal: 5 });
    store.dispatch(loadSite(1, 'Wood'));                    // Wood is in the slot
    store.dispatch(simulateTick());
    expect(swing(store)).toBeNull();                        // no Wood left to add, and Coal must wait
    expect(count(store, 'Coal')).toBe(5);
  });

  test('inserters fill fuel and input only to 20% of the limit, leaving the rest with the player', () => {
    const store = electric();                               // 1 furnace: limit 10, so fill to 2
    give(store, { Wood: 20, 'Iron Ore': 20 });
    store.dispatch(simulateTicks(400));
    const site = site1(store);
    expect((site.fuel.Wood || 0)).toBeLessThanOrEqual(2);
    expect(site.input + (site.cycle ? 1 : 0)).toBeLessThanOrEqual(2);
    expect(count(store, 'Wood')).toBeGreaterThanOrEqual(15);  // most Wood is still free (e.g. for repairs)
  });

  test('a Burner Inserter refuels itself with the best fuel first', () => {
    const store = fedSite();
    give(store, { Wood: 5, Coal: 1 });
    store.dispatch(simulateTick());
    expect(ins(store).swing).toMatchObject({ target: 'self', item: 'Coal' });
  });
});

describe('single fuel slot when loading by hand (D21)', () => {
  test('a second fuel type is refused until the first burns out', () => {
    const store = fedSite({ inserters: 0 });
    give(store, { Wood: 1, Coal: 1 });
    store.dispatch(loadSite(1, 'Wood'));
    store.dispatch(loadSite(1, 'Coal'));
    expect(site1(store).fuel).toEqual({ Wood: 1 });
    expect(store.getState().notifications.messages.at(-1).text)
      .toBe('This machine is burning Wood. Add more Wood, or wait for it to burn out.');
  });

  test('hand-loading can still fill to the full limit (20% is for inserters only)', () => {
    const store = fedSite({ inserters: 0 });
    give(store, { Wood: 10 });
    for (let i = 0; i < 10; i++) store.dispatch(loadSite(1, 'Wood'));
    expect(site1(store).fuel.Wood).toBe(10);
  });
});
