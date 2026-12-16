// Day and night (stage 8.10, Q8.17).
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../../store';
import { gameTick } from '../game/gameSlice';
import { serialize } from '../../persistence';
import { useUiPref, UI_PREFS_KEY } from '../../../hooks/useUiPref';
import Night, { SofterNightsToggle, SOFTER_NIGHTS_PREF } from '../../../Components/Night';
import DayNightHud from '../../../Components/DayNightHud';
import { TICKS_PER_DAY, timeOfDay, selectTimeOfDay, darknessAt, shownDarkness, phaseOf } from './daylight';
import { DARKEST, SOFT_NIGHT_MAX } from '../../../data/daylight';

const atTick = (store, n) => { for (let i = 0; i < n; i++) store.dispatch(gameTick()); };

test('one day is 10 minutes of ticks, and a new game starts at the start of the day', () => {
  expect(TICKS_PER_DAY).toBe(12000);
  expect(selectTimeOfDay(makeStore().getState())).toBe(0);
  expect(timeOfDay(6000)).toBe(0.5);
  expect(timeOfDay(12000)).toBe(0);                    // a full cycle comes back round
});

test("Factorio's split: day 50%, dusk 20%, night 10%, dawn 20%", () => {
  expect([0, 0.49, 0.5, 0.69, 0.7, 0.79, 0.8, 0.99].map(phaseOf))
    .toEqual(['day', 'day', 'dusk', 'dusk', 'night', 'night', 'dawn', 'dawn']);
});

test('darkness eases from 0 to near black at night and back, with no jumps', () => {
  expect(darknessAt(0.25)).toBe(0);
  expect(darknessAt(0.5)).toBe(0);
  expect(darknessAt(0.6)).toBeCloseTo(DARKEST / 2, 6);    // halfway through dusk
  expect(darknessAt(0.52)).toBeLessThan(DARKEST * 0.1);  // the S-curve starts slowly
  expect(darknessAt(0.75)).toBe(DARKEST);
  expect(darknessAt(0.9)).toBeCloseTo(DARKEST / 2, 6);
  expect(darknessAt(0.99999)).toBeCloseTo(0, 3);
  expect(DARKEST).toBe(0.95);
});

test('ACCEPTANCE: Softer nights never lets the page go past half dark', () => {
  for (const t of [0.55, 0.6, 0.7, 0.75, 0.85]) {
    expect(shownDarkness(t, true)).toBeLessThanOrEqual(SOFT_NIGHT_MAX);
  }
  expect(shownDarkness(0.75, true)).toBe(0.5);
  expect(shownDarkness(0.75, false)).toBe(0.95);
  expect(shownDarkness(0.25, true)).toBe(0);
});

test('the clock is the saved tick count, so it survives a save', () => {
  const store = makeStore();
  atTick(store, 9000);
  expect(serialize(store.getState()).game.tickCount).toBe(9000);
  expect(phaseOf(selectTimeOfDay(store.getState()))).toBe('night');
});

// App holds the setting and passes it to both, as in App.js
const NightWithToggle = () => {
  const [softer, setSofter] = useUiPref(SOFTER_NIGHTS_PREF, false);
  return (<><SofterNightsToggle softer={softer} setSofter={setSofter} /><Night softer={softer} /></>);
};

test('the overlay darkens at night, and the Softer nights toggle softens it at once', () => {
  window.localStorage.removeItem(UI_PREFS_KEY);
  const store = makeStore();
  render(<Provider store={store}><NightWithToggle /></Provider>);
  const night = screen.getByTestId('night');
  expect(night.dataset.darkness).toBe('0');
  act(() => atTick(store, 9000));                     // t = 0.75: full night
  expect(night.dataset.darkness).toBe('0.95');
  const toggle = screen.getByRole('button', { name: /Softer nights: off/ });
  fireEvent.click(toggle);
  expect(screen.getByRole('button', { name: /Softer nights: on/ })).toHaveAttribute('aria-pressed', 'true');
  expect(night.dataset.darkness).toBe('0.5');
  expect(JSON.parse(window.localStorage.getItem(UI_PREFS_KEY))[SOFTER_NIGHTS_PREF]).toBe(true);
});

test('the light follows the mouse, a tap, or keyboard focus', () => {
  render(<Provider store={makeStore()}><NightWithToggle /></Provider>);
  const night = screen.getByTestId('night');
  // jsdom has no PointerEvent coordinates, so send a MouseEvent of the same type (browsers send PointerEvents)
  act(() => { window.dispatchEvent(new MouseEvent('pointermove', { clientX: 120, clientY: 80 })); });
  expect(night.style.getPropertyValue('--light-x')).toBe('120px');
  expect(night.style.getPropertyValue('--light-y')).toBe('80px');
  const button = screen.getByRole('button');
  button.getBoundingClientRect = () => ({ left: 10, top: 20, width: 100, height: 40 });
  act(() => button.focus());
  expect(night.style.getPropertyValue('--light-x')).toBe('60px');
  expect(night.style.getPropertyValue('--light-y')).toBe('40px');
});

test('the HUD shows the phase, and the time until the next one', () => {
  const store = makeStore();
  render(<Provider store={store}><DayNightHud /></Provider>);
  expect(screen.getByRole('img', { name: 'Time of day: Day. Dusk in 5:00.' })).toBeInTheDocument();
  act(() => atTick(store, 8400));                  // t = 0.7: night begins
  expect(screen.getByRole('img', { name: 'Time of day: Night. Dawn in 1:00.' })).toBeInTheDocument();
});
