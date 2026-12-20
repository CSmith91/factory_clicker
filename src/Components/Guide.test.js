// The beginner's guide (D39): next-step card, outlines, opening spotlight.
import React from 'react';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../app/store';
import { makeSite1Store } from '../testUtils';
import { serialize } from '../app/persistence';
import { changeInventory } from '../app/inventory';
import { simulateTicks } from '../app/engine/simulateTick';
import { guideStep } from '../app/features/guide/guideSteps';
import { hideGuide } from '../app/features/guide/guideSlice';
import { unlockItem, setVisibility } from '../app/features/research/researchSlice';
import { unlock } from '../app/features/ingredients/ingredientsSlice';
import { unlockTool } from '../app/features/tools/toolsSlice';
import { addMachineToSite, chooseMachineType, chooseRecipe, loadSite } from '../app/features/sites/sitesThunks';
import App from '../App';

beforeAll(() => { window.HTMLMediaElement.prototype.play = () => Promise.resolve(); });
beforeEach(() => { window.localStorage.clear(); jest.useFakeTimers(); });
afterEach(() => jest.useRealTimers());

const startGame = (store = makeStore()) => {
  render(<Provider store={store}><App /></Provider>);
  return store;
};
const runGame = (ms) => act(() => { jest.advanceTimersByTime(ms); });
const step = (store) => guideStep(store.getState());

// Site 1 cleared, furnace1 and hammer1 researched, and one Stone Furnace placed there.
const furnaceStore = (recipe = 'Brick') => {
  const store = makeSite1Store();
  ['furnace1', 'hammer1'].forEach(key => store.dispatch(unlockItem(key)));
  store.dispatch(setVisibility({ key: 'smelt1', isVisible: true }));
  ['Stone Furnace', 'Brick', 'Iron Plate'].forEach(itemName => store.dispatch(unlock({ itemName })));
  changeInventory(store.dispatch, 'Stone Furnace', 1);
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(addMachineToSite(1));
  if (recipe) store.dispatch(chooseRecipe(1, recipe));
  return store;
};

test('a player who only clicks what the guide outlines gets from a new game to Gears', () => {
  const store = startGame();
  const seen = new Set();
  for (let i = 0; i < 250 && step(store); i++) {
    seen.add(step(store).id);
    const outlined = [
      ...screen.getAllByRole('button', { hidden: true }),
      ...screen.queryAllByRole('listitem', { hidden: true }),
    ].filter(el => el.classList.contains('guide-target') && !el.disabled);
    const research = within(screen.getByRole('region', { name: 'Next step' })).queryAllByRole('button')
      .find(el => el.classList.contains('affordable'));
    const next = outlined.pop() || research;
    if (next) fireEvent.click(next);
    runGame(1100);
  }
  expect(store.getState().unlockables.craft1.unlocked).toBe(true);
  expect(screen.queryByRole('region', { name: 'Next step' })).not.toBeInTheDocument();   // finished: gone
  for (const id of ['clear-trees', 'research-furnace1', 'mine-ore', 'bank-ore', 'research-hammer1', 'craft-furnace',
    'choose-function', 'place-furnace', 'choose-recipe', 'load-input', 'load-fuel', 'wait', 'bank-output',
    'research-smelt1', 'research-craft1']) {
    expect([...seen]).toContain(id);
  }
}, 60000);

test('a new game opens with Site 1 spotlit; "Got it" dismisses it and it stays dismissed', () => {
  const store = startGame();
  expect(screen.getByTestId('spotlight')).toBeInTheDocument();
  expect(screen.getByRole('note')).toHaveTextContent('You can get Wood by clearing trees.');
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(screen.queryByTestId('spotlight')).not.toBeInTheDocument();
  expect(serialize(store.getState()).guide.spotlightSeen).toBe(true);
});

test('clicking Clear trees, or Escape, also ends the spotlight', () => {
  const store = startGame();
  fireEvent.click(screen.getAllByRole('button', { name: 'Clear trees' })[0]);
  expect(store.getState().sites.clearing.siteId).toBe(1);
  runGame(1000);
  expect(screen.queryByTestId('spotlight')).not.toBeInTheDocument();   // a tree is down: not shown again
});

test('Escape dismisses the spotlight', () => {
  startGame();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByTestId('spotlight')).not.toBeInTheDocument();
});

test('after the Hammer, with nothing on the Research screen, the guide says to craft a furnace', () => {
  const store = makeSite1Store();
  ['furnace1', 'hammer1'].forEach(key => store.dispatch(unlockItem(key)));
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(unlockTool({ toolName: 'Hammer' }));
  changeInventory(store.dispatch, 'Stone', 5);
  startGame(store);
  expect(screen.getByText(/You can now craft a Stone Furnace/)).toBeInTheDocument();
  expect(step(store).goal).toBeNull();                                           // no research to show yet
  const tab = screen.getByRole('button', { name: 'Production' });                // the recipe is behind this tab
  expect(tab).toHaveClass('guide-target');
  fireEvent.click(tab);
  expect(screen.getByRole('button', { name: 'Craft Stone Furnace' })).toHaveClass('guide-target');
});

test('brick step: 2 Stone each, then fuel, with the amounts read from the data', () => {
  const store = furnaceStore();
  changeInventory(store.dispatch, 'Stone', 6);
  changeInventory(store.dispatch, 'Wood', 2);
  expect(step(store)).toMatchObject({ id: 'load-input', targets: ['site:1:add:Stone'], goal: 'smelt1' });
  expect(step(store).text).toMatch('Each Brick takes 2 Stone, and you need 3 Brick.');
  for (let i = 0; i < 6; i++) store.dispatch(loadSite(1, 'Stone'));
  expect(step(store)).toMatchObject({ id: 'load-fuel', targets: ['site:1:add:Wood'] });
  store.dispatch(loadSite(1, 'Wood'));
  store.dispatch(loadSite(1, 'Wood'));
  expect(step(store).id).toBe('wait');
  store.dispatch(simulateTicks(3 * 64 + 5));                                      // 3 Bricks at 3.2 s
  expect(step(store)).toMatchObject({ id: 'bank-output', targets: ['site:1:bank:Brick'] });
});

test('with no Wood left for fuel it points at the next trees', () => {
  const store = furnaceStore();
  changeInventory(store.dispatch, 'Stone', 6);
  for (let i = 0; i < 6; i++) store.dispatch(loadSite(1, 'Stone'));
  expect(step(store)).toMatchObject({ id: 'clear-trees', targets: ['site:2:clear'] });
  expect(step(store).text).toMatch('The furnace needs fuel.');
});

test('an odd Stone left in the furnace blocks Iron Plate: the guide says how to empty it', () => {
  const store = furnaceStore();
  store.dispatch(unlockItem('smelt1'));
  changeInventory(store.dispatch, 'Stone', 1);
  store.dispatch(loadSite(1, 'Stone'));
  expect(step(store)).toMatchObject({ id: 'empty-site', targets: ['site:1:minus'] });
});

test('Hide guide removes the card, outlines and spotlight, and is saved with the game', () => {
  const store = startGame();
  fireEvent.click(screen.getByRole('button', { name: 'Hide guide' }));
  expect(screen.queryByRole('region', { name: 'Next step' })).not.toBeInTheDocument();
  expect(screen.queryByTestId('spotlight')).not.toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'Clear trees' })[0]).not.toHaveClass('guide-target');
  expect(serialize(store.getState()).guide.hidden).toBe(true);
});

test('players already past Gears never see it', () => {
  const store = makeStore();
  store.dispatch(unlockItem('craft1'));
  expect(step(store)).toBeNull();
  store.dispatch(hideGuide());
  expect(step(store)).toBeNull();
});
