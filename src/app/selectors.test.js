import { makeStore } from './store';
import {
  selectOres, selectIngredients, selectResearch, selectTools,
  getStorageLimit, selectIsBankFull,
} from './selectors';
import { incrementOreCount } from './features/ores/oresSlice';
import { incrementBankCount } from './features/patches/patchesSlice';
import { decrementDurability } from './features/tools/toolsSlice';

describe('merge selectors (definitions + state)', () => {
  test('an ore combines its definition and its state', () => {
    const ores = selectOres(makeStore().getState());
    expect(ores['Wood']).toEqual(expect.objectContaining({ canHandMine: true, fuelValue: 2, craftTime: 0.5, count: 0, harvested: 0 }));
    expect(ores['Stone'].patch).toEqual({ number: 1, size: 120000 });
  });

  test('an ingredient combines its definition and its state', () => {
    const gear = selectIngredients(makeStore().getState())['Gear'];
    expect(gear).toEqual(expect.objectContaining({ group: 'i5', cost: { 'Iron Plate': 2 }, craftTime: 0.5, count: 0 }));
  });

  test('research and tools merge too', () => {
    const state = makeStore().getState();
    expect(selectResearch(state).furnace1).toEqual(expect.objectContaining({ title: 'Stone Furnace', cost: { Wood: 5 }, isVisible: true, unlocked: false }));
    expect(selectTools(state).Axe).toEqual(expect.objectContaining({ corrodeRate: 0.5, durability: 100 }));
  });

  test('state changes show through, and the merged object is memoised', () => {
    const store = makeStore();
    const before = selectOres(store.getState());
    expect(selectOres(store.getState())).toBe(before);          // same state → same object (no needless re-render)
    store.dispatch(incrementOreCount({ itemName: 'Stone', amount: 3 }));
    const after = selectOres(store.getState());
    expect(after).not.toBe(before);
    expect(after['Stone'].count).toBe(3);
  });
});

describe('storage caps', () => {
  const storage = { Ores: 30, Ingredients: 50, Machines: 20, Error: 69 };
  test.each([
    ['Wood', 30],               // ore
    ['Gear', 50],               // ingredient
    ['Stone Furnace', 20],      // machine
    ['Burner Inserter', 50],    // inserters count as ingredients, not machines
    ['Not An Item', 69],        // unknown → Error bucket
  ])('%s → %i', (item, cap) => {
    expect(getStorageLimit(storage, item)).toBe(cap);
  });

  test('bank is full once it reaches the ore cap', () => {
    const store = makeStore();
    store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 29 }));
    expect(selectIsBankFull(store.getState(), 'Stone')).toBe(false);
    store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 1 }));
    expect(selectIsBankFull(store.getState(), 'Stone')).toBe(true);
  });
});

test('tool wear uses the corrodeRate from the definitions', () => {
  const store = makeStore();
  store.dispatch(decrementDurability({ toolName: 'Hammer', amount: 2 }));   // 2 × 1.5
  expect(store.getState().tools.Hammer.durability).toBe(97);
});
