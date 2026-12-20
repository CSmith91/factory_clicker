// How the craft queue is drawn: grouping and Factorio-style stacking.
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../app/store';
import CraftQueue from './CraftQueue';
import { incrementOreCount } from '../app/features/ores/oresSlice';
import { incrementIngredientCount, incrementIngredientIdleCount } from '../app/features/ingredients/ingredientsSlice';
import { queueCraft } from '../app/features/crafting/craftingThunks';
import { tickCraft, finishCraft, removeJob } from '../app/features/queue/craftQueueSlice';

const give = (store, items) => {
  for (const [name, amount] of Object.entries(items)) {
    if (store.getState().ores[name]) {
      store.dispatch(incrementOreCount({ itemName: name, amount }));
    } else {
      store.dispatch(incrementIngredientCount({ itemName: name, amount }));
      if ('idleCount' in store.getState().ingredients[name]) {
        store.dispatch(incrementIngredientIdleCount({ itemName: name, amount }));
      }
    }
  }
};

// The queue as text, e.g. ['3 Gear', '1 Stone Furnace', '1 Burner Drill'], read from each tile's accessible name
const showQueue = (store) => {
  render(<Provider store={store}><CraftQueue /></Provider>);
  return { read: () => screen.getAllByRole('button').map(tile => tile.getAttribute('aria-label')) };
};

test('two single clicks that need intermediates repeat the pattern: a, 2b, c, a, 2b, c', () => {
  const store = makeStore();
  give(store, { 'Iron Plate': 18, Stone: 10 });
  store.dispatch(queueCraft('Burner Drill'));
  store.dispatch(queueCraft('Burner Drill'));
  expect(showQueue(store).read()).toEqual([
    '3 Gear', '1 Stone Furnace', '1 Burner Drill',
    '3 Gear', '1 Stone Furnace', '1 Burner Drill',
  ]);
});

test('a x5 batch is grouped: 5a, 10b, 5c', () => {
  const store = makeStore();
  give(store, { 'Iron Plate': 45, Stone: 25 });
  store.dispatch(queueCraft('Burner Drill', 5));
  expect(showQueue(store).read()).toEqual(['15 Gear', '5 Stone Furnace', '5 Burner Drill']);
});

test('a single click needing no intermediates stacks onto the previous final: a, 2b, 2c', () => {
  const store = makeStore();
  give(store, { 'Iron Plate': 9, Stone: 5 });
  store.dispatch(queueCraft('Burner Drill'));                          // crafts its Gears and furnace
  give(store, { 'Iron Plate': 3, Gear: 3, 'Stone Furnace': 1 });
  store.dispatch(queueCraft('Burner Drill'));                          // needs nothing crafted first
  const { read } = showQueue(store);
  expect(read()).toEqual(['3 Gear', '1 Stone Furnace', '2 Burner Drill']);

  // Clicking the stack cancels the newest job; the first keeps its place
  const [first] = store.getState().craftQueue.jobs;
  fireEvent.click(screen.getByRole('button', { name: '2 Burner Drill' }));
  expect(store.getState().craftQueue.jobs.map(j => j.id)).toEqual([first.id]);
});

test('plain single clicks stack; batches never stack', () => {
  const store = makeStore();
  give(store, { 'Iron Plate': 30 });
  store.dispatch(queueCraft('Gear'));
  store.dispatch(queueCraft('Gear'));
  store.dispatch(queueCraft('Gear', 5));
  store.dispatch(queueCraft('Gear'));
  expect(showQueue(store).read()).toEqual(['2 Gear', '5 Gear', '1 Gear']);
});

// The wipe must never run backwards between crafts: each craft gets a new wipe element, while the
// tile itself stays (a rebuilt tile would also drop a click that was half way through).
test.each([
  ['a x5 batch', (store) => { store.dispatch(queueCraft('Gear', 5)); }, (store) => { store.dispatch(finishCraft()); }],
  ['stacked single clicks', (store) => { store.dispatch(queueCraft('Gear')); store.dispatch(queueCraft('Gear')); },
    (store) => { store.dispatch(removeJob(store.getState().craftQueue.jobs[0].id)); }],
])('the next craft in a stack starts a fresh wipe on the same tile: %s', (_, queue, finishOne) => {
  const store = makeStore();
  give(store, { 'Iron Plate': 10 });
  queue(store);
  showQueue(store);
  const tile = screen.getByRole('button');
  const wipe = () => screen.getByTestId('craft-wipe');
  const first = wipe();
  act(() => { store.dispatch(tickCraft()); });
  expect(wipe()).toBe(first);          // same craft: the same wipe glides on
  act(() => { finishOne(store); });
  expect(screen.getByRole('button')).toBe(tile);
  expect(wipe()).not.toBe(first);
});
