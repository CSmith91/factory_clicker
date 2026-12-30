// Smoke test: the whole app renders and the core early-game loop works end to end.
// (Replaces Create React App's starter "learn react" test.)
import React from 'react';
import { render, screen, fireEvent, act, cleanup, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from './app/store';
import App from './App';
import { addAlert } from './app/features/notifications/notificationsSlice';
import { unlock, incrementIngredientCount } from './app/features/ingredients/ingredientsSlice';
import { incrementOreCount } from './app/features/ores/oresSlice';
import { unlockItem } from './app/features/research/researchSlice';
import { decrementDurability } from './app/features/tools/toolsSlice';
import { fillFraction } from './Components/progress';
import { chooseMachineType } from './app/features/sites/sitesThunks';
import { site1ClearedState } from './testUtils';
import { changeInventory } from './app/inventory';
import { incrementBankCount } from './app/features/patches/patchesSlice';

beforeAll(() => {
  // jsdom can't play audio. A plain function is used, because CRA resets jest.fn stubs between tests.
  window.HTMLMediaElement.prototype.play = () => Promise.resolve();
});

// Pass a state to start from it (e.g. site1ClearedState()); default is a new game.
const startGame = (state) => {
  const store = makeStore(state);
  render(<Provider store={store}><App /></Provider>);
  return store;
};

// React Testing Library 13 + React 18.3 logs a deprecation warning about its own `act`; ignore only that one.
const gameErrors = (spy) => spy.mock.calls.filter(c => !String(c[0]).includes('ReactDOMTestUtils.act'));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('renders the main sections and the game loop runs at 20 ticks per second', () => {
  const store = startGame();
  expect(screen.getByText('Resource Patches')).toBeInTheDocument();
  expect(screen.getByText('Sectors')).toBeInTheDocument();
  expect(screen.getByText('Inventory')).toBeInTheDocument();
  expect(screen.queryByText(/^Tick:/)).not.toBeInTheDocument();   // tick counter is debug-only (D14)

  act(() => { jest.advanceTimersByTime(1000); });
  expect(store.getState().game.tickCount).toBe(20);
});

test('clear trees on a blocked site: Wood goes straight into the inventory (D6)', () => {
  const store = startGame();
  expect(screen.queryByText('Get Wood')).not.toBeInTheDocument();   // D7: no Wood patch while trees remain
  expect(screen.queryByText('Find Wood')).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Clear trees' })[0]);   // site 1
  expect(store.getState().sites.clearing).toEqual({ siteId: 1, ticksDone: 0, ticksNeeded: 10 });   // 0.5 s, like Get Wood
  act(() => { jest.advanceTimersByTime(600); });
  const s = store.getState();
  expect(s.ores['Wood'].count).toBe(1);
  expect(s.ores['Wood'].harvested).toBe(1);
  expect(s.tools.Axe.durability).toBe(99.5);  // Axe wears 0.5 per use
  expect(screen.getByText('Trees left: 4')).toBeInTheDocument();   // site 1 starts with 5
});

test('only sites with trees remaining show the tree picture', () => {
  startGame();
  // Start: all three sites are blocked by trees (site 1 has only 5)
  expect(screen.getAllByAltText('Trees')).toHaveLength(3);
  expect(screen.queryByAltText('Landfill')).not.toBeInTheDocument();
});

test('a cleared site with no function chosen shows landfill; choosing a furnace removes it', () => {
  const store = startGame(site1ClearedState());
  // Site 1 cleared, no function chosen yet
  expect(screen.getAllByAltText('Landfill')).toHaveLength(1);
  act(() => {
    store.dispatch(unlock({ itemName: 'Stone Furnace' }));
    store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  });
  expect(screen.queryByAltText('Landfill')).not.toBeInTheDocument();
});

test('furnace site controls: − / + stepper, recipe icons, and + on an input slot', () => {
  const store = startGame(site1ClearedState());
  act(() => {
    store.dispatch(unlock({ itemName: 'Stone Furnace' }));
    store.dispatch(unlock({ itemName: 'Iron Plate' }));
    changeInventory(store.dispatch, 'Stone Furnace', 1);   // also updates the idle pool
    changeInventory(store.dispatch, 'Iron Ore', 3);
    store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add Stone Furnace' }));
  expect(store.getState().sites.list[0].machines).toBe(1);
  const recipe = screen.getByRole('button', { name: 'Iron Plate' });
  expect(recipe).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(recipe);
  expect(screen.getByRole('button', { name: 'Iron Plate' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Add Iron Ore' }));
  expect(store.getState().sites.list[0].input).toBe(1);
  fireEvent.click(screen.getByRole('button', { name: 'Remove Stone Furnace' }));
  expect(store.getState().sites.list[0].machines).toBe(0);
});

test('a patch collapses to a thumbnail that still banks, and stays collapsed after a reload', () => {
  window.localStorage.removeItem('factory-clicker-ui');
  const store = startGame();
  act(() => { store.dispatch(incrementBankCount({ itemName: 'Stone', amount: 3 })); });
  fireEvent.click(screen.getByRole('button', { name: 'Collapse Stone' }));
  expect(screen.queryByText('Get Stone')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Bank Stone' }));
  expect(store.getState().ores.Stone.count).toBe(3);
  // A fresh page load reads the remembered choice (stored apart from the game save)
  cleanup();
  startGame();
  expect(screen.getByRole('button', { name: 'Expand Stone' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Expand Stone' }));
  expect(screen.getByText('Get Stone')).toBeInTheDocument();
  window.localStorage.removeItem('factory-clicker-ui');
});

test('craft tiles show each cost as have/need: red when short, amber when the rest will be crafted', () => {
  window.localStorage.removeItem('factory-clicker-ui');
  const store = startGame();
  act(() => {
    store.dispatch(unlockItem('hammer1'));
    store.dispatch(unlockItem('inserters1'));
    store.dispatch(unlock({ itemName: 'Gear' }));
    store.dispatch(unlock({ itemName: 'Burner Inserter' }));
    store.dispatch(incrementIngredientCount({ itemName: 'Iron Plate', amount: 1 }));
  });
  // Gear needs 2 Iron Plate; with 1 the line is red and the tile is blocked, with the reason as a tooltip
  const gear = screen.getByRole('button', { name: 'Craft Gear' });
  expect(gear).toHaveClass('blocked');
  expect(gear).toHaveAttribute('title', 'Not enough resources to craft Gear.');
  const plateLine = screen.getByTitle('Iron Plate: have 1, need 2 (not enough)');
  expect(plateLine).toHaveClass('short');
  expect(plateLine).toHaveTextContent('1/2');

  act(() => { store.dispatch(incrementIngredientCount({ itemName: 'Iron Plate', amount: 2 })); });   // 3 plates
  expect(screen.getByRole('button', { name: 'Craft Gear' })).not.toHaveClass('blocked');

  // Tabs in the old game's (and Factorio's) order: Logistics, Production, Intermediate Products.
  // Production isn't revealed yet here; Intermediate Products is open at the start.
  expect(screen.getAllByRole('button', { name: /^(Logistics|Production|Intermediate Products)$/ }).map(b => b.title))
    .toEqual(['Logistics', 'Intermediate Products']);
  expect(screen.getByTitle('Intermediate Products')).toHaveClass('active');

  // Burner Inserter needs 1 Gear + 1 Iron Plate: no Gear, but 3 plates make one, so Gear is amber
  fireEvent.click(screen.getByAltText('Logistics'));
  const inserter = screen.getByRole('button', { name: 'Craft Burner Inserter' });
  expect(inserter).not.toHaveClass('blocked');
  const gearLine = screen.getByTitle('Gear: have 0, need 1 (the rest will be crafted)');
  expect(gearLine).toHaveClass('will-craft');
});

test('the Craft panel hides and comes back; Stock always shows what you own', () => {
  window.localStorage.removeItem('factory-clicker-ui');
  const store = startGame();
  act(() => {
    store.dispatch(unlockItem('hammer1'));
    store.dispatch(unlock({ itemName: 'Gear' }));
  });
  expect(screen.getByRole('button', { name: 'Craft Gear' })).toBeInTheDocument();
  expect(screen.getByAltText('Gear')).toBeInTheDocument();                      // the Stock tile
  fireEvent.click(screen.getByRole('button', { name: 'Hide crafting' }));
  expect(screen.queryByRole('button', { name: 'Craft Gear' })).not.toBeInTheDocument();
  expect(screen.getByAltText('Gear')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show crafting' }));
  expect(screen.getByRole('button', { name: 'Craft Gear' })).toBeInTheDocument();
  window.localStorage.removeItem('factory-clicker-ui');
});

test('mine stone by hand, then bank it into the inventory', () => {
  const store = startGame();
  fireEvent.click(screen.getByText('Get Stone'));
  expect(store.getState().patches.mining['Stone']).toEqual({ ticksDone: 0, ticksNeeded: 20 });   // 1 s = 20 ticks
  act(() => { jest.advanceTimersByTime(1100); });
  expect(store.getState().patches.banks['Stone']).toBe(1);
  expect(store.getState().tools.Pickaxe.durability).toBe(99);

  fireEvent.click(screen.getByAltText('Stone Img'));
  expect(store.getState().ores['Stone'].count).toBe(1);
  expect(store.getState().patches.banks['Stone']).toBe(0);
});

test('a broken tool makes its buttons inert, with a tooltip saying why', () => {
  const store = startGame();
  act(() => {
    store.dispatch(decrementDurability({ toolName: 'Pickaxe', amount: 100 }));
    store.dispatch(decrementDurability({ toolName: 'Axe', amount: 200 }));
  });
  const stone = screen.getByRole('button', { name: 'Get Stone' });
  expect(stone).toBeDisabled();
  expect(stone).toHaveClass('inert');
  expect(stone).toHaveAttribute('title', 'Your Pickaxe is broken. Repair it to mine Stone.');
  const clear = screen.getAllByRole('button', { name: 'Clear trees' })[0];
  expect(clear).toBeDisabled();
  expect(clear).toHaveClass('inert');
  fireEvent.click(stone);
  expect(store.getState().patches.mining['Stone']).toBeUndefined();
  expect(store.getState().notifications.messages).toHaveLength(0);   // no warning spam
});

test('progress fills aim one tick ahead, so the last tick draws 100%', () => {
  expect(fillFraction(19, 20)).toBe(1);   // was 95% for a 20-tick mine
  expect(fillFraction(4, 5)).toBe(1);     // was 80% for tree-clearing after axe2
  expect(fillFraction(0, 20)).toBe(0.05);
});

test('Reset game button is always shown and asks before wiping', () => {
  const store = startGame();
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  act(() => { store.dispatch(incrementOreCount({ itemName: 'Stone', amount: 3 })); });
  fireEvent.click(screen.getByRole('button', { name: 'Reset game' }));
  expect(confirm).toHaveBeenCalled();
  expect(store.getState().ores['Stone'].count).toBe(3);   // cancelled: nothing happens
  confirm.mockRestore();
});

test('Weapons, Tools & Repairs shows each unlocked tool\'s condition, with a repair button once worn', () => {
  const store = startGame();
  expect(screen.getByText('Weapons, Tools & Repairs')).toBeInTheDocument();
  expect(screen.getByText('Axe Condition: 100%')).toBeInTheDocument();
  expect(screen.getByText('Pickaxe Condition: 100%')).toBeInTheDocument();
  expect(screen.queryByText(/Hammer Condition/)).not.toBeInTheDocument();   // locked until hammer1
  expect(screen.queryByRole('button', { name: /Repair/ })).not.toBeInTheDocument();

  act(() => { store.dispatch(decrementDurability({ toolName: 'Pickaxe', amount: 100 })); });
  expect(screen.getByText('Pickaxe Condition: 0% (broken)')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Repair Pickaxe (5 Wood)' })).toBeInTheDocument();
});

test('clicking an item twice quickly while crafting queues both (the grid is not rebuilt each tick)', () => {
  const store = startGame();
  act(() => {
    store.dispatch(unlockItem('hammer1'));
    store.dispatch(unlock({ itemName: 'Gear' }));
    store.dispatch(incrementIngredientCount({ itemName: 'Iron Plate', amount: 10 }));
  });
  const gear = screen.getByRole('button', { name: 'Craft Gear' });
  fireEvent.click(gear);
  act(() => { jest.advanceTimersByTime(100); });           // two ticks of crafting re-render the panel
  expect(gear).toBeInTheDocument();                        // the same DOM node survived: before the fix it was replaced
  fireEvent.click(gear);
  expect(store.getState().craftQueue.jobs).toHaveLength(2);
});

test('the craft tile sweeps like a clock: --craft-progress rises from 0 as the craft runs', () => {
  const store = startGame();
  act(() => {
    store.dispatch(unlockItem('hammer1'));
    store.dispatch(unlock({ itemName: 'Gear' }));
    store.dispatch(incrementIngredientCount({ itemName: 'Iron Plate', amount: 10 }));
  });
  fireEvent.click(screen.getByRole('button', { name: 'Craft Gear' }));
  const progress = () => Number(screen.getByTestId('craft-wipe').style.getPropertyValue('--craft-progress'));
  expect(progress()).toBeLessThan(0.2);
  act(() => { jest.advanceTimersByTime(250); });
  expect(progress()).toBeGreaterThan(0);
  expect(progress()).toBeLessThan(1);
});

test('the function menu lists only revealed purposes: Furnace at the start, Power after the Boilers research (8.1)', () => {
  const store = startGame(site1ClearedState());
  fireEvent.click(screen.getByRole('button', { name: 'Select function' }));
  expect(screen.getByText('Furnace')).toBeInTheDocument();
  expect(screen.queryByText(/Power/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Assembler/)).not.toBeInTheDocument();
  act(() => { store.dispatch(unlockItem('boiler')); });
  fireEvent.click(screen.getByText('Power', { selector: 'li' }));   // one layout, so chosen straight away (8.4); the top bar also says "Power"
  expect(screen.getByText('Site #1: Power')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add Boiler' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add Steam Engine' })).toBeInTheDocument();
});

test('the Select function button opens the sites menu, which shows only unlocked furnace types', () => {
  const store = startGame(site1ClearedState());
  fireEvent.click(screen.getByText('Site #1'));
  expect(screen.queryByText('Select Function:')).not.toBeInTheDocument();   // the tile itself no longer opens the menu
  fireEvent.click(screen.getByRole('button', { name: 'Select function' }));
  expect(screen.getByText('Select Function:')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Furnace'));
  expect(screen.getByText('No furnace unlocked yet.')).toBeInTheDocument();
  act(() => { store.dispatch(unlock({ itemName: 'Stone Furnace' })); });
  expect(screen.getByText('Stone Furnace', { selector: 'li' })).toBeInTheDocument();   // the Research panel also says "Stone Furnace"
  expect(screen.queryByText('Steel Furnace', { selector: 'li' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Stone Furnace', { selector: 'li' }));
  expect(store.getState().sites.list[0]).toMatchObject({ status: 'active', purpose: 'furnace', machineType: 'Stone Furnace' });
  expect(screen.getByText('Site #1: Stone Furnace')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Select function' })).not.toBeInTheDocument();
});

test('research screen: opens from the top bar; researching the first reveals the next', () => {
  const store = startGame();
  expect(screen.queryByRole('dialog', { name: 'Research' })).not.toBeInTheDocument();   // hidden until opened
  fireEvent.click(screen.getByRole('button', { name: 'Research' }));
  expect(screen.getByRole('dialog', { name: 'Research' })).toBeInTheDocument();
  // The beginner's guide shows the same card outside the screen (D39), so look inside the dialog
  const dialog = within(screen.getByRole('dialog', { name: 'Research' }));
  const furnace = dialog.getByRole('button', { name: /Stone Furnace/ });
  expect(furnace).toBeDisabled();                                        // needs 5 Wood

  act(() => { store.dispatch(incrementOreCount({ itemName: 'Wood', amount: 5 })); });
  fireEvent.click(dialog.getByRole('button', { name: /Stone Furnace/ }));
  expect(store.getState().unlockables.furnace1.unlocked).toBe(true);
  expect(dialog.getByRole('button', { name: /Hammer/ })).toBeInTheDocument();
  expect(screen.getByText('Stone Furnace', { selector: 'p' })).toBeInTheDocument();   // listed under Completed Research
  fireEvent.click(screen.getByRole('button', { name: 'Close research' }));
  expect(screen.queryByRole('dialog', { name: 'Research' })).not.toBeInTheDocument();
});

test('the Research button shows a "ready" badge when research is affordable; T and Esc open and close it', () => {
  const store = startGame();
  expect(screen.getByRole('button', { name: 'Research' })).toBeInTheDocument();
  act(() => { store.dispatch(incrementOreCount({ itemName: 'Wood', amount: 5 })); });   // Stone Furnace costs 5 Wood
  expect(screen.getByRole('button', { name: 'Research (1 ready)' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 't' });
  expect(screen.getByRole('dialog', { name: 'Research' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: 'Research' })).not.toBeInTheDocument();
});

test('alerts appear and expire after 4 seconds, each on its own clock', () => {
  const store = startGame();
  act(() => { store.dispatch(addAlert('hello test')); });
  expect(screen.getByText('hello test')).toBeInTheDocument();
  act(() => { jest.advanceTimersByTime(3000); });
  act(() => { store.dispatch(addAlert('second')); });          // must not extend the first one
  act(() => { jest.advanceTimersByTime(1100); });
  expect(screen.queryByText('hello test')).not.toBeInTheDocument();
  expect(store.getState().notifications.playAudio).toBe(false);
  expect(screen.getByText('second')).toBeInTheDocument();
  act(() => { jest.advanceTimersByTime(3000); });
  expect(screen.queryByText('second')).not.toBeInTheDocument();
});

test('at most 5 alerts: a 6th replaces the oldest at once', () => {
  const store = startGame();
  act(() => { for (let i = 1; i <= 6; i++) store.dispatch(addAlert(`alert ${i}`)); });
  expect(store.getState().notifications.messages.map(m => m.text))
    .toEqual(['alert 2', 'alert 3', 'alert 4', 'alert 5', 'alert 6']);
  expect(screen.queryByText('alert 1')).not.toBeInTheDocument();
  expect(screen.getByText('alert 6')).toBeInTheDocument();
});

test('craft a Gear by clicking it, see it in the queue, then cancel one; logs no errors', () => {
  const errorSpy = jest.spyOn(console, 'error');
  const store = startGame();
  act(() => {
    store.dispatch(unlock({ itemName: 'Gear' }));
    store.dispatch(unlockItem('hammer1'));
    store.dispatch(incrementIngredientCount({ itemName: 'Iron Plate', amount: 4 }));
  });

  fireEvent.click(screen.getByRole('button', { name: 'Craft Gear' }));
  expect(store.getState().ingredients['Iron Plate'].count).toBe(2);
  expect(screen.getByAltText('Crafting Gear')).toBeInTheDocument();
  act(() => { jest.advanceTimersByTime(550); });                 // a Gear takes 0.5 s
  expect(store.getState().ingredients['Gear'].count).toBe(1);
  expect(screen.queryByAltText('Crafting Gear')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Craft Gear' }));                  // queue another, then cancel it
  fireEvent.click(screen.getByAltText('Crafting Gear'));
  expect(store.getState().ingredients['Iron Plate'].count).toBe(2);
  expect(store.getState().craftQueue.jobs).toEqual([]);

  fireEvent.click(screen.getByRole('button', { name: 'Craft Gear' }));
  fireEvent.click(screen.getByRole('button', { name: 'Craft Gear' }));                  // no Iron Plate left
  expect(screen.getByText('Not enough resources to craft Gear.')).toBeInTheDocument();
  expect(gameErrors(errorSpy)).toEqual([]);
  errorSpy.mockRestore();
});
