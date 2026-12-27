// Settings (stage 11.5+, D47): the top-bar dropdown that now holds the Softer nights switch.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../app/store';
import App from '../App';
import { UI_PREFS_KEY } from '../hooks/useUiPref';
import { SOFTER_NIGHTS_PREF } from './Night';

beforeAll(() => {
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();   // jsdom can't play audio
});
beforeEach(() => {
  jest.useFakeTimers();
  window.localStorage.removeItem(UI_PREFS_KEY);
});
afterEach(() => jest.useRealTimers());

const startGame = () => render(<Provider store={makeStore()}><App /></Provider>);
const settingsButton = () => screen.getByRole('button', { name: 'Settings' });

test('Softer nights has moved from the top bar into Settings', () => {
  startGame();
  expect(screen.queryByRole('button', { name: /Softer nights/ })).not.toBeInTheDocument();
  fireEvent.click(settingsButton());
  expect(settingsButton()).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Softer nights: off/ })).toBeInTheDocument();
});

test('the switch inside Settings still softens the night and is remembered', () => {
  startGame();
  fireEvent.click(settingsButton());
  fireEvent.click(screen.getByRole('button', { name: /Softer nights: off/ }));
  expect(screen.getByRole('button', { name: /Softer nights: on/ })).toHaveAttribute('aria-pressed', 'true');
  expect(JSON.parse(window.localStorage.getItem(UI_PREFS_KEY))[SOFTER_NIGHTS_PREF]).toBe(true);
});

test('Esc, the button again, or a click outside closes Settings', () => {
  startGame();
  fireEvent.click(settingsButton());
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();

  fireEvent.click(settingsButton());
  fireEvent.click(settingsButton());
  expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();

  fireEvent.click(settingsButton());
  fireEvent.mouseDown(screen.getByText('Sectors'));
  expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();
});

test('the Settings button is not lit at night (the user chose dark, like Pollution)', () => {
  startGame();
  expect(settingsButton()).not.toHaveClass('lit-at-night');
});
