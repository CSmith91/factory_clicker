import { makeStore, rootReducer } from '../store';
import { simulateTick, simulateTicks } from './simulateTick';
import { startMining } from '../features/patches/patchesThunks';
import { incrementBankCount } from '../features/patches/patchesSlice';
import { serialize, mergeSaved } from '../persistence';
import { decrementDurability } from '../features/tools/toolsSlice';

describe('manual mining driven by the tick', () => {
  test('Stone takes 1 s = 20 ticks, then lands in the bank with the usual tool and patch rules', () => {
    const store = makeStore();
    store.dispatch(startMining('Stone'));
    expect(store.getState().patches.mining['Stone']).toEqual({ ticksDone: 0, ticksNeeded: 20 });

    store.dispatch(simulateTicks(19));
    expect(store.getState().patches.banks['Stone']).toBeUndefined();   // not yet

    store.dispatch(simulateTick());                                     // tick 20
    const s = store.getState();
    expect(s.patches.banks['Stone']).toBe(1);
    expect(s.patches.mining['Stone']).toBeUndefined();                  // job finished
    expect(s.tools.Pickaxe.durability).toBe(99);
    expect(s.ores['Stone'].patch.size).toBe(119999);
    expect(s.game.tickCount).toBe(20);
  });

  test('clicking again while mining does not restart or double up', () => {
    const store = makeStore();
    store.dispatch(startMining('Stone'));
    store.dispatch(simulateTicks(5));
    store.dispatch(startMining('Stone'));
    expect(store.getState().patches.mining['Stone'].ticksDone).toBe(5);
  });

  test('two ores can be mined at the same time', () => {
    const store = makeStore();
    store.dispatch(startMining('Stone'));      // 20 ticks
    store.dispatch(startMining('Iron Ore'));   // 20 ticks
    store.dispatch(simulateTicks(20));
    expect(store.getState().patches.banks).toEqual({ Stone: 1, 'Iron Ore': 1 });
  });

  test('a broken Pickaxe stops mining from starting at all (no fake mine, no wipe)', () => {
    const store = makeStore();
    store.dispatch(decrementDurability({ toolName: 'Pickaxe', amount: 100 }));
    store.dispatch(startMining('Stone'));
    expect(store.getState().patches.mining['Stone']).toBeUndefined();
  });

  test('a full bank stops mining from starting', () => {
    const store = makeStore();
    store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 30 }));
    store.dispatch(startMining('Stone'));
    expect(store.getState().patches.mining['Stone']).toBeUndefined();
  });

  test('a mine in progress survives save and reload, then finishes', () => {
    const store = makeStore();
    store.dispatch(startMining('Stone'));
    store.dispatch(simulateTicks(15));

    const saved = JSON.parse(JSON.stringify(serialize(store.getState())));   // as it would be in localStorage
    const initial = rootReducer(undefined, { type: '@@test/init' });
    const reloaded = makeStore(mergeSaved(initial, saved));

    expect(reloaded.getState().patches.mining['Stone'].ticksDone).toBe(15);
    reloaded.dispatch(simulateTicks(5));
    expect(reloaded.getState().patches.banks['Stone']).toBe(1);
  });
});
