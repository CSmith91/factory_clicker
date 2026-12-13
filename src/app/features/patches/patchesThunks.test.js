import { makeStore } from '../../store';
import { addToBank, bankItem } from './patchesThunks';
import { incrementBankCount } from './patchesSlice';
import { incrementOreCount } from '../ores/oresSlice';
import { resetDurability } from '../tools/toolsSlice';

const lastAlert = (store) => {
  const msgs = store.getState().notifications.messages;
  return msgs.length ? msgs[msgs.length - 1].text : undefined;
};

describe('addToBank (mining)', () => {
  test('manual stone mining: +1 bank, pickaxe wears, patch shrinks', () => {
    const store = makeStore();
    store.dispatch(addToBank('Stone', 1, 'manual'));
    const s = store.getState();
    expect(s.patches.banks['Stone']).toBe(1);
    expect(s.tools.Pickaxe.durability).toBe(99);
    expect(s.ores['Stone'].patch.size).toBe(119999);
  });

  test('manual wood mining uses the axe and counts as harvested', () => {
    const store = makeStore();
    store.dispatch(addToBank('Wood', 1, 'manual'));
    const s = store.getState();
    expect(s.tools.Axe.durability).toBe(99.5);
    expect(s.ores['Wood'].harvested).toBe(1);
  });

  test('machine mining does not wear tools', () => {
    const store = makeStore();
    store.dispatch(addToBank('Iron Ore', 1, 'machine'));
    expect(store.getState().tools.Pickaxe.durability).toBe(100);
    expect(store.getState().patches.banks['Iron Ore']).toBe(1);
  });

  test('full bank: nothing added, alert for manual mining', () => {
    const store = makeStore();
    store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 30 }));   // ore cap is 30
    store.dispatch(addToBank('Stone', 1, 'manual'));
    expect(store.getState().patches.banks['Stone']).toBe(30);
    expect(lastAlert(store)).toBe('Storage is full. You cannot mine Stone.');
  });

  test('broken tool: nothing added, alert', () => {
    const store = makeStore();
    store.dispatch(resetDurability({ toolName: 'Pickaxe', value: 0 }));
    store.dispatch(addToBank('Stone', 1, 'manual'));
    expect(store.getState().patches.banks['Stone']).toBeUndefined();
    expect(lastAlert(store)).toBe('Your Pickaxe is broken. You cannot mine Stone.');
  });
});

describe('bankItem (bank → inventory)', () => {
  test('moves everything when it fits', () => {
    const store = makeStore();
    store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 5 }));
    store.dispatch(bankItem('Stone'));
    expect(store.getState().ores['Stone'].count).toBe(5);
    expect(store.getState().patches.banks['Stone']).toBe(0);
  });

  test('moves only what fits and leaves the rest in the bank', () => {
    const store = makeStore();
    store.dispatch(incrementOreCount({ itemName: 'Stone', amount: 25 }));     // inventory cap 30 → room for 5
    store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 8 }));
    store.dispatch(bankItem('Stone'));
    expect(store.getState().ores['Stone'].count).toBe(30);
    expect(store.getState().patches.banks['Stone']).toBe(3);
  });

  test('inventory full: alert, nothing moves', () => {
    const store = makeStore();
    store.dispatch(incrementOreCount({ itemName: 'Stone', amount: 30 }));
    store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 2 }));
    store.dispatch(bankItem('Stone'));
    expect(store.getState().patches.banks['Stone']).toBe(2);
    expect(lastAlert(store)).toBe('Stone is full.');
  });
});
