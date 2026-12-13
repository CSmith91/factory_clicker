// Smoke test: the whole app renders and the core early-game loop works end to end.
// (Replaces Create React App's starter "learn react" test.)
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from './app/store';
import App from './App';
import { addAlert } from './app/features/notifications/notificationsSlice';
import { unlock } from './app/features/ingredients/ingredientsSlice';
import { unlockItem } from './app/features/research/researchSlice';

beforeAll(() => {
  // jsdom can't play audio. A plain function is used, because CRA resets jest.fn stubs between tests.
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
});

const renderGame = () => {
  const store = makeStore();
  render(<Provider store={store}><App /></Provider>);
  return store;
};

// React Testing Library 13 + React 18.3 logs a deprecation warning about its own `act`; ignore only that one.
const gameErrors = (spy) => spy.mock.calls.filter(c => !String(c[0]).includes('ReactDOMTestUtils.act'));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('renders the main sections and the tick counter runs', () => {
  renderGame();
  expect(screen.getByText('Resource Patches')).toBeInTheDocument();
  expect(screen.getByText('Sectors')).toBeInTheDocument();
  expect(screen.getByText('Inventory')).toBeInTheDocument();

  act(() => { jest.advanceTimersByTime(1000); });   // 125 ms per tick → 8 per second
  expect(screen.getByText(/^Tick: \d+$/).textContent).toBe('Tick: 8');
});

test('mine wood by hand, then bank it into the inventory', () => {
  const store = renderGame();
  fireEvent.click(screen.getByText('Get Wood'));
  act(() => { jest.advanceTimersByTime(600); });    // Wood takes 0.5 s
  expect(store.getState().patches.banks['Wood']).toBe(1);
  expect(store.getState().tools.Axe.durability).toBe(99.5);  // Axe wears 0.5 per use

  fireEvent.click(screen.getByAltText('Wood Img'));
  expect(store.getState().ores['Wood'].count).toBe(1);
  expect(store.getState().patches.banks['Wood']).toBe(0);
});

test('sites menu opens and shows furnace types', () => {
  renderGame();
  fireEvent.click(screen.getByText('Site #1'));
  expect(screen.getByText('Select Function:')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Furnace'));
  expect(screen.getByText('Stone Furnace')).toBeInTheDocument();
});

test('alerts appear and expire after 5 seconds', () => {
  const store = renderGame();
  act(() => { store.dispatch(addAlert('hello test')); });
  expect(screen.getByText('hello test')).toBeInTheDocument();
  act(() => { jest.advanceTimersByTime(5100); });
  expect(screen.queryByText('hello test')).not.toBeInTheDocument();
  expect(store.getState().notifications.playAudio).toBe(false);
});

test('crafting shows the "being rebuilt" notice (until Phase 4) and logs no errors', () => {
  const errorSpy = jest.spyOn(console, 'error');
  const store = renderGame();
  act(() => {
    store.dispatch(unlock({ itemName: 'Gear' }));
    store.dispatch(unlockItem('hammer1'));
  });
  fireEvent.click(screen.getByAltText('Gear'));
  expect(screen.getByText(/Crafting is being rebuilt/)).toBeInTheDocument();
  expect(gameErrors(errorSpy)).toEqual([]);
  errorSpy.mockRestore();
});
