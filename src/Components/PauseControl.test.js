// Pausing the game (2026-12-19): top-bar button, Space, banner; not saved.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../app/store';
import { serialize } from '../app/persistence';
import { createGameLoop } from '../app/engine/gameLoop';
import { PauseButton, PausedBanner, selectPaused } from './PauseControl';

const setup = () => {
  const store = makeStore();
  render(
    <Provider store={store}>
      <PauseButton />
      <PausedBanner />
      <input aria-label="A text field" />
    </Provider>
  );
  return store;
};
const paused = (store) => selectPaused(store.getState());

test('the button pauses and resumes; amber with a banner while paused', () => {
  const store = setup();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  expect(paused(store)).toBe(true);
  expect(screen.getByRole('button', { name: 'Resume' })).toHaveClass('paused');
  expect(screen.getByRole('button', { name: 'Resume' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Paused.');
  fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
  expect(paused(store)).toBe(false);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('Space pauses and resumes from anywhere, instead of pressing the focused button', () => {
  const store = setup();
  const button = screen.getByRole('button', { name: 'Pause' });
  button.focus();
  const notPrevented = fireEvent.keyDown(button, { key: ' ', code: 'Space' });
  expect(notPrevented).toBe(false);                                        // the browser's own Space action is cancelled
  expect(paused(store)).toBe(true);
  fireEvent.keyDown(window, { key: ' ', code: 'Space', repeat: true });    // holding Space: no flicker
  expect(paused(store)).toBe(true);
  fireEvent.keyDown(window, { key: ' ', code: 'Space' });
  expect(paused(store)).toBe(false);
});

test('Space is left alone while typing or with Ctrl held', () => {
  const store = setup();
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'A text field' }), { key: ' ', code: 'Space' });
  fireEvent.keyDown(window, { key: ' ', code: 'Space', ctrlKey: true });
  expect(paused(store)).toBe(false);
});

test('the pause is not saved: a reload always starts running', () => {
  const store = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  expect(serialize(store.getState())).not.toHaveProperty('debug');
});

test('while paused the game loop runs no ticks, and picks up without a catch-up', () => {
  let t = 0;
  let isPaused = true;
  const ran = [];
  const loop = createGameLoop({ runTicks: n => ran.push(n), isPaused: () => isPaused, now: () => t });
  t += 5000;
  expect(loop.frame()).toBe(0);            // 5 s paused: nothing simulated
  isPaused = false;
  t += 100;
  expect(loop.frame()).toBe(2);            // only the 100 ms since resuming (2 ticks of 50 ms)
  expect(ran).toEqual([2]);
});
