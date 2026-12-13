// The Debug panel only appears in testMode, so it's tested on its own here.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../app/store';
import Debug from './Debug';

const showDebug = () => {
  const store = makeStore();
  render(<Provider store={store}><Debug /></Provider>);
  return store;
};

test('shows the tick count, and Step advances exactly one tick', () => {
  const store = showDebug();
  expect(screen.getByText('Tick: 0')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Step'));
  expect(store.getState().game.tickCount).toBe(1);
  expect(screen.getByText('Tick: 1')).toBeInTheDocument();
});

test('Pause / Resume toggles the paused flag', () => {
  const store = showDebug();
  fireEvent.click(screen.getByText('Pause'));
  expect(store.getState().debug.paused).toBe(true);
  fireEvent.click(screen.getByText('Resume'));
  expect(store.getState().debug.paused).toBe(false);
});

test('speed buttons set the game speed', () => {
  const store = showDebug();
  fireEvent.click(screen.getByText('100×'));
  expect(store.getState().debug.speed).toBe(100);
  fireEvent.click(screen.getByText('1×'));
  expect(store.getState().debug.speed).toBe(1);
});
