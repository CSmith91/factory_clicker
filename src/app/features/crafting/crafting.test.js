// Hand crafting (Phase 4). Many of these cases come from bugs in the old game's commit history.
import { makeStore, rootReducer } from '../../store';
import { planCraft } from './planner';
import { queueCraft, cancelCraft } from './craftingThunks';
import { simulateTicks } from '../../engine/simulateTick';
import { selectIncoming } from '../../selectors';
import { serialize, mergeSaved } from '../../persistence';
import { incrementOreCount } from '../ores/oresSlice';
import { incrementIngredientCount, incrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import { adjustDurability } from '../tools/toolsSlice';
import { INGREDIENT_DEFS } from '../../../data/items';

// A fresh store with some inventory. Machines given here are idle (not placed).
const storeWith = (items = {}, { placed = {} } = {}) => {
  const store = makeStore();
  for (const [name, amount] of Object.entries(items)) {
    if (store.getState().ores[name]) {
      store.dispatch(incrementOreCount({ itemName: name, amount }));
    } else {
      store.dispatch(incrementIngredientCount({ itemName: name, amount }));
      if (INGREDIENT_DEFS[name].isMachine) {
        store.dispatch(incrementIngredientIdleCount({ itemName: name, amount: amount - (placed[name] || 0) }));
      }
    }
  }
  return store;
};

const count = (store, name) => (store.getState().ores[name] || store.getState().ingredients[name]).count;
const hammer = (store) => store.getState().tools.Hammer.durability;
const jobs = (store) => store.getState().craftQueue.jobs;

// ---------------------------------------------------------------------
// The planner (pure)
// ---------------------------------------------------------------------
describe('planner', () => {
  test('Electronic Circuit from plates: crafts 2 Wire first, 1 Wire is surplus', () => {
    const plan = planCraft(storeWith({ 'Copper Plate': 2, 'Iron Plate': 1 }).getState(), 'Electronic Circuit');
    expect(plan.units).toBe(1);
    expect(plan.steps).toEqual([{ item: 'Wire', crafts: 2 }, { item: 'Electronic Circuit', crafts: 1 }]);
    expect(plan.consumed).toEqual({ 'Copper Plate': 2, 'Iron Plate': 1 });
    expect(plan.surplus).toEqual({ Wire: 1 });
    expect(plan.hammerCost).toBe(4.5);     // 3 crafts × 1.5
  });

  test('uses Wire already in the inventory before crafting more', () => {
    const plan = planCraft(storeWith({ Wire: 2, 'Copper Plate': 5, 'Iron Plate': 1 }).getState(), 'Electronic Circuit');
    expect(plan.consumed).toEqual({ Wire: 2, 'Copper Plate': 1, 'Iron Plate': 1 });
    expect(plan.steps).toEqual([{ item: 'Wire', crafts: 1 }, { item: 'Electronic Circuit', crafts: 1 }]);
    expect(plan.surplus).toEqual({ Wire: 1 });
  });

  test('Advanced Circuit: the whole tree, grouped, deepest first', () => {
    const plan = planCraft(storeWith({ 'Copper Plate': 10, 'Iron Plate': 5, Plastic: 2 }).getState(), 'Advanced Circuit');
    expect(plan.steps).toEqual([
      { item: 'Wire', crafts: 5 },                  // 4 for the circuit + 6 for 2 Electronic Circuits = 10 Wire
      { item: 'Electronic Circuit', crafts: 2 },
      { item: 'Advanced Circuit', crafts: 1 },
    ]);
    expect(plan.consumed).toEqual({ 'Copper Plate': 5, 'Iron Plate': 2, Plastic: 2 });
    expect(plan.surplus).toEqual({});
  });

  test('missing Plastic (not hand-craftable) fails, whatever else you have', () => {
    const plan = planCraft(storeWith({ 'Copper Plate': 50, 'Iron Plate': 50 }).getState(), 'Advanced Circuit');
    expect(plan).toEqual({ units: 0, reason: 'resources' });
  });

  test('Burner Drill uses an IDLE Stone Furnace, never a placed one', () => {
    const idle = planCraft(storeWith({ 'Iron Plate': 9, 'Stone Furnace': 2 }, { placed: { 'Stone Furnace': 1 } }).getState(), 'Burner Drill');
    expect(idle.consumed).toEqual({ 'Iron Plate': 9, 'Stone Furnace': 1 });

    // The only furnace is placed: a new one is crafted from Stone instead
    const placed = planCraft(storeWith({ 'Iron Plate': 9, 'Stone Furnace': 1, Stone: 5 }, { placed: { 'Stone Furnace': 1 } }).getState(), 'Burner Drill');
    expect(placed.consumed).toEqual({ 'Iron Plate': 9, Stone: 5 });
    expect(placed.steps.map(s => s.item)).toEqual(['Gear', 'Stone Furnace', 'Burner Drill']);
  });

  test('a ×5 batch pools surplus: 5 Electronic Circuits from 8 Copper Plate (not 10)', () => {
    const plan = planCraft(storeWith({ 'Copper Plate': 8, 'Iron Plate': 5 }).getState(), 'Electronic Circuit', 5);
    expect(plan.units).toBe(5);
    expect(plan.steps).toEqual([{ item: 'Wire', crafts: 8 }, { item: 'Electronic Circuit', crafts: 5 }]);
    expect(plan.consumed).toEqual({ 'Copper Plate': 8, 'Iron Plate': 5 });
    expect(plan.surplus).toEqual({ Wire: 1 });
    expect(plan.hammerCost).toBe(19.5);    // 13 crafts × 1.5
  });

  test('a batch stops at the first unit it cannot afford', () => {
    const plan = planCraft(storeWith({ 'Copper Plate': 7, 'Iron Plate': 5 }).getState(), 'Electronic Circuit', 5);
    expect(plan.units).toBe(4);
  });

  test('never changes the static recipe data', () => {
    const before = JSON.stringify(INGREDIENT_DEFS);
    planCraft(storeWith({ 'Copper Plate': 8, 'Iron Plate': 5 }).getState(), 'Electronic Circuit', 5);
    planCraft(storeWith({ 'Copper Plate': 50, 'Iron Plate': 50 }).getState(), 'Advanced Circuit');
    expect(JSON.stringify(INGREDIENT_DEFS)).toBe(before);
  });
});

// ---------------------------------------------------------------------
// Queueing, ticking, cancelling
// ---------------------------------------------------------------------
describe('queue', () => {
  test('resources and hammer wear are taken when the craft is queued', () => {
    const store = storeWith({ 'Copper Plate': 2, 'Iron Plate': 1 });
    store.dispatch(queueCraft('Electronic Circuit'));
    expect(count(store, 'Copper Plate')).toBe(0);
    expect(count(store, 'Iron Plate')).toBe(0);
    expect(hammer(store)).toBe(95.5);
    expect(selectIncoming(store.getState())).toEqual({ 'Electronic Circuit': 1, Wire: 1 });
  });

  test('Electronic Circuit from plates takes 30 ticks (3 crafts × 0.5 s)', () => {
    const store = storeWith({ 'Copper Plate': 2, 'Iron Plate': 1 });
    store.dispatch(queueCraft('Electronic Circuit'));
    store.dispatch(simulateTicks(29));
    expect(count(store, 'Electronic Circuit')).toBe(0);
    store.dispatch(simulateTicks(1));
    expect(count(store, 'Electronic Circuit')).toBe(1);
    expect(count(store, 'Wire')).toBe(1);            // the surplus is handed over at the end
    expect(jobs(store)).toEqual([]);
  });

  test('intermediates never appear in the inventory mid-craft', () => {
    const store = storeWith({ 'Copper Plate': 2, 'Iron Plate': 1 });
    store.dispatch(queueCraft('Electronic Circuit'));
    store.dispatch(simulateTicks(20));               // both Wire crafts done
    expect(count(store, 'Wire')).toBe(0);
  });

  test('a batch delivers its finals one by one, after all intermediates', () => {
    const store = storeWith({ 'Copper Plate': 8, 'Iron Plate': 5 });
    store.dispatch(queueCraft('Electronic Circuit', 5));
    store.dispatch(simulateTicks(8 * 10));           // 8 Wire crafts
    expect(count(store, 'Electronic Circuit')).toBe(0);
    store.dispatch(simulateTicks(10));
    expect(count(store, 'Electronic Circuit')).toBe(1);
    store.dispatch(simulateTicks(40));
    expect(count(store, 'Electronic Circuit')).toBe(5);
    expect(count(store, 'Wire')).toBe(1);
  });

  test('a crafted machine arrives idle (ready to place)', () => {
    const store = storeWith({ Stone: 5 });
    store.dispatch(queueCraft('Stone Furnace'));
    store.dispatch(simulateTicks(10));
    expect(store.getState().ingredients['Stone Furnace']).toMatchObject({ count: 1, idleCount: 1 });
  });

  test('cancel mid-craft: full refund, including the hammer (D15)', () => {
    const store = storeWith({ 'Copper Plate': 2, 'Iron Plate': 1 });
    store.dispatch(queueCraft('Electronic Circuit'));
    store.dispatch(simulateTicks(25));
    store.dispatch(cancelCraft(jobs(store)[0].id));
    expect(count(store, 'Copper Plate')).toBe(2);
    expect(count(store, 'Iron Plate')).toBe(1);
    expect(count(store, 'Wire')).toBe(0);
    expect(hammer(store)).toBe(100);
    expect(jobs(store)).toEqual([]);
  });

  test('cancel a batch part-way: delivered units are kept, the rest is refunded exactly', () => {
    const store = storeWith({ 'Copper Plate': 8, 'Iron Plate': 5 });
    store.dispatch(queueCraft('Electronic Circuit', 5));
    store.dispatch(simulateTicks(8 * 10 + 2 * 10));  // all Wire + 2 circuits
    expect(count(store, 'Electronic Circuit')).toBe(2);
    store.dispatch(cancelCraft(jobs(store)[0].id));

    // 2 circuits cost 3 Copper Plate (6 Wire) + 2 Iron Plate + 5 crafts of hammer wear
    expect(count(store, 'Electronic Circuit')).toBe(2);
    expect(count(store, 'Copper Plate')).toBe(5);
    expect(count(store, 'Iron Plate')).toBe(3);
    expect(count(store, 'Wire')).toBe(0);
    expect(hammer(store)).toBe(92.5);
  });

  test('a refund may go over the storage cap (D15)', () => {
    const store = storeWith({ 'Iron Plate': 2 });
    store.dispatch(queueCraft('Gear'));
    store.dispatch(incrementIngredientCount({ itemName: 'Iron Plate', amount: 50 }));   // fill the store meanwhile
    store.dispatch(cancelCraft(jobs(store)[0].id));
    expect(count(store, 'Iron Plate')).toBe(52);
  });
});

// ---------------------------------------------------------------------
// Checks and alerts (same text and order as the old game)
// ---------------------------------------------------------------------
describe('checks', () => {
  const lastAlert = (store) => {
    const list = store.getState().notifications.messages;
    return list[list.length - 1].text;
  };

  test('not enough resources: alert, nothing taken', () => {
    const store = storeWith({ 'Iron Plate': 1 });
    expect(store.dispatch(queueCraft('Gear'))).toBe(false);
    expect(lastAlert(store)).toBe('Not enough resources to craft Gear.');
    expect(count(store, 'Iron Plate')).toBe(1);
    expect(hammer(store)).toBe(100);
  });

  test('storage full, counting what the queue is already making', () => {
    const store = storeWith({ Gear: 49, 'Iron Plate': 4 });
    expect(store.dispatch(queueCraft('Gear'))).toBe(true);
    expect(store.dispatch(queueCraft('Gear'))).toBe(false);
    expect(lastAlert(store)).toBe('Storage is full. You cannot craft Gear.');
  });

  test('a batch stops when the store would be full', () => {
    const store = storeWith({ Gear: 47, 'Iron Plate': 20 });
    store.dispatch(queueCraft('Gear', 5));
    expect(jobs(store)[0].units).toBe(3);
  });

  test('broken hammer', () => {
    const store = storeWith({ 'Iron Plate': 2 });
    store.dispatch(adjustDurability({ toolName: 'Hammer', delta: -100 }));
    store.dispatch(queueCraft('Gear'));
    expect(lastAlert(store)).toBe('Your Hammer is broken. You cannot craft Gear.');
  });

  test('a craft may wear the hammer down to exactly 0 (D16), then it is broken', () => {
    const store = storeWith({ 'Copper Plate': 4, 'Iron Plate': 2 });
    store.dispatch(adjustDurability({ toolName: 'Hammer', delta: -95.5 }));   // 4.5 left; the circuit needs exactly 4.5
    expect(store.dispatch(queueCraft('Electronic Circuit'))).toBe(true);
    expect(hammer(store)).toBe(0);
    store.dispatch(queueCraft('Electronic Circuit'));
    expect(lastAlert(store)).toBe('Your Hammer is broken. You cannot craft Electronic Circuit.');
  });

  test('a batch also stops where the hammer would go below 0', () => {
    const store = storeWith({ 'Iron Plate': 20 });
    store.dispatch(adjustDurability({ toolName: 'Hammer', delta: -95.5 }));   // 4.5 left = 3 Gear crafts
    store.dispatch(queueCraft('Gear', 5));
    expect(jobs(store)[0].units).toBe(3);
    expect(hammer(store)).toBe(0);
  });

  test('hammer would break partway through', () => {
    const store = storeWith({ 'Copper Plate': 2, 'Iron Plate': 1 });
    store.dispatch(adjustDurability({ toolName: 'Hammer', delta: -96 }));   // 4 left; the circuit needs 4.5
    store.dispatch(queueCraft('Electronic Circuit'));
    expect(lastAlert(store)).toBe('Your hammer will break before crafting Electronic Circuit. Either repair it or craft more intermediary ingredients.');
    expect(count(store, 'Copper Plate')).toBe(2);
  });
});

// ---------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------
test('a craft in progress survives save and load', () => {
  const store = storeWith({ 'Copper Plate': 2, 'Iron Plate': 1 });
  store.dispatch(queueCraft('Electronic Circuit'));
  store.dispatch(simulateTicks(15));

  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const loaded = makeStore(mergeSaved(initial, saved));

  loaded.dispatch(simulateTicks(14));
  expect(count(loaded, 'Electronic Circuit')).toBe(0);
  loaded.dispatch(simulateTicks(1));
  expect(count(loaded, 'Electronic Circuit')).toBe(1);
});
