// Bulk add / remove (stage 11.5+, D47): repeatAction, the Bulk Handling research, and the
// [−5] / [+5] buttons beside every stepper and slot.
import React from 'react';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import App from '../App';
import { makeSite1Store } from '../testUtils';
import { changeInventory } from './inventory';
import { repeatAction, selectBulkAmounts } from './repeatAction';
import { unlock } from './features/ingredients/ingredientsSlice';
import { unlockItem } from './features/research/researchSlice';
import { applyResearch, checkResearchVisibility } from './features/research/researchThunks';
import {
  chooseMachineType, chooseRecipe, addMachineToSite, removeMachineFromSite, loadSite,
} from './features/sites/sitesThunks';
import { UI_PREFS_KEY } from '../hooks/useUiPref';

const site1 = (store) => store.getState().sites.list.find(s => s.id === 1);
const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);

// Site 1 as an Iron Plate furnace site, with `owned` Stone Furnaces in the inventory and `placed` of them on it.
const furnaceStore = ({ owned = 1, placed = 0 } = {}) => {
  const store = makeSite1Store();
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(unlock({ itemName: 'Iron Plate' }));
  give(store, { 'Stone Furnace': owned });
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, 'Iron Plate'));
  for (let i = 0; i < placed; i++) store.dispatch(addMachineToSite(1));
  return store;
};

describe('repeatAction: does what it can, 1 to N (D47)', () => {
  test('+5 with 3 idle furnaces places 3, quietly', () => {
    const store = furnaceStore({ owned: 3 });
    const done = store.dispatch(repeatAction(() => addMachineToSite(1), 5));
    expect(done).toBe(3);
    expect(site1(store).machines).toBe(3);
    expect(alerts(store)).toEqual([]);   // some were placed, so "no idle" on the 4th is no error
  });

  test('+5 when not even one fits behaves exactly like + (same single alert)', () => {
    const single = furnaceStore({ owned: 0 });
    single.dispatch(addMachineToSite(1));
    const bulk = furnaceStore({ owned: 0 });
    expect(bulk.dispatch(repeatAction(() => addMachineToSite(1), 5))).toBe(0);
    expect(alerts(bulk)).toEqual(alerts(single));
    expect(alerts(bulk)).toHaveLength(1);
    expect(site1(bulk)).toEqual(site1(single));
  });

  test('+5 stops at the site cap', () => {
    const store = furnaceStore({ owned: 30 });
    const cap = 10;   // BASE_MACHINES_PER_SITE before any research
    store.dispatch(repeatAction(() => addMachineToSite(1), 5));
    store.dispatch(repeatAction(() => addMachineToSite(1), 5));
    expect(site1(store).machines).toBe(cap);
    expect(store.dispatch(repeatAction(() => addMachineToSite(1), 5))).toBe(0);
    expect(alerts(store).at(-1)).toMatch(/This site is full/);
  });

  test('−5 removes what is there', () => {
    const store = furnaceStore({ owned: 2, placed: 2 });
    expect(store.dispatch(repeatAction(() => removeMachineFromSite(1), 5))).toBe(2);
    expect(site1(store).machines).toBe(0);
    expect(store.getState().ingredients['Stone Furnace'].idleCount).toBe(2);
  });

  test('a slot +5 is limited by what you own', () => {
    const store = furnaceStore({ owned: 1, placed: 1 });
    give(store, { 'Iron Ore': 3 });
    expect(store.dispatch(repeatAction(() => loadSite(1, 'Iron Ore'), 5))).toBe(3);
    expect(site1(store).input).toBe(3);
    expect(store.getState().ores['Iron Ore'].count).toBe(0);
  });

  test('a slot +5 is limited by the slot (10 per machine)', () => {
    const store = furnaceStore({ owned: 1, placed: 1 });
    give(store, { 'Iron Ore': 20 });
    for (let i = 0; i < 8; i++) store.dispatch(loadSite(1, 'Iron Ore'));
    expect(store.dispatch(repeatAction(() => loadSite(1, 'Iron Ore'), 5))).toBe(2);
    expect(site1(store).input).toBe(10);
    expect(store.getState().ores['Iron Ore'].count).toBe(10);
  });
});

describe('Bulk Handling research (D47)', () => {
  test('appears once you own a Firearm Magazine, and gives the amount 5', () => {
    const store = makeSite1Store();
    store.dispatch(checkResearchVisibility());
    expect(store.getState().unlockables.bulkManualAdd1.isVisible).toBe(false);
    give(store, { 'Firearm Magazine': 1 });
    store.dispatch(checkResearchVisibility());
    expect(store.getState().unlockables.bulkManualAdd1.isVisible).toBe(true);

    expect(selectBulkAmounts(store.getState())).toEqual([]);
    give(store, { Inserter: 20 });
    store.dispatch(applyResearch('bulkManualAdd1'));
    expect(store.getState().unlockables.bulkManualAdd1.unlocked).toBe(true);
    expect(store.getState().ingredients.Inserter.count).toBe(0);
    expect(selectBulkAmounts(store.getState())).toEqual([5]);
  });

  test('Bulk Handling 2 (D53): appears once Automation is researched, costs 20 Long Inserters, adds the amount 10', () => {
    const store = makeSite1Store();
    store.dispatch(unlockItem('bulkManualAdd1'));
    store.dispatch(checkResearchVisibility());
    expect(store.getState().unlockables.bulkManualAdd2.isVisible).toBe(false);
    store.dispatch(unlockItem('automation1'));
    store.dispatch(checkResearchVisibility());
    expect(store.getState().unlockables.bulkManualAdd2.isVisible).toBe(true);
    give(store, { 'Long Inserter': 20 });
    expect(store.dispatch(applyResearch('bulkManualAdd2'))).toBe(true);
    expect(store.getState().ingredients['Long Inserter'].count).toBe(0);
    expect(selectBulkAmounts(store.getState())).toEqual([5, 10]);
  });
});

describe('the bulk buttons on screen (D47)', () => {
  beforeAll(() => { window.HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.removeItem(UI_PREFS_KEY);
  });
  afterEach(() => jest.useRealTimers());

  const startWith = (store) => render(<Provider store={store}><App /></Provider>);

  test('hidden until Bulk Handling is researched; then [+5] works beside [+]', () => {
    const store = furnaceStore({ owned: 3 });
    startWith(store);
    expect(screen.queryByRole('button', { name: 'Add Stone Furnace (5 at once)' })).not.toBeInTheDocument();
    act(() => { store.dispatch(unlockItem('bulkManualAdd1')); });
    fireEvent.click(screen.getByRole('button', { name: 'Add Stone Furnace (5 at once)' }));
    expect(site1(store).machines).toBe(3);
    expect(screen.getByRole('button', { name: 'Remove Stone Furnace (5 at once)' })).toHaveTextContent('−5');
    expect(screen.getByRole('button', { name: 'Add Iron Ore (5 at once)' })).toHaveTextContent('+5');
  });

  test('Settings lists the amount and can hide the bulk buttons', () => {
    const store = furnaceStore({ owned: 3 });
    store.dispatch(unlockItem('bulkManualAdd1'));
    startWith(store);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const panel = screen.getByRole('dialog', { name: 'Settings' });
    expect(within(panel).getByRole('combobox', { name: 'Bulk amount' })).toHaveValue('5');
    fireEvent.click(within(panel).getByRole('button', { name: /Bulk buttons: shown/ }));
    expect(screen.queryByRole('button', { name: 'Add Stone Furnace (5 at once)' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Stone Furnace' })).toBeInTheDocument();   // the single + stays
  });

  test('with Bulk Handling 2, Settings offers 5 or 10, and 10 changes the buttons (D53)', () => {
    const store = furnaceStore({ owned: 12 });
    store.dispatch(unlockItem('bulkManualAdd1'));
    store.dispatch(unlockItem('bulkManualAdd2'));
    startWith(store);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const amount = within(screen.getByRole('dialog', { name: 'Settings' })).getByRole('combobox', { name: 'Bulk amount' });
    expect(within(amount).getAllByRole('option').map(o => o.textContent)).toEqual(['5', '10']);
    fireEvent.change(amount, { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add Stone Furnace (10 at once)' }));
    expect(site1(store).machines).toBe(10);
  });

  test('Settings has no bulk section before the research', () => {
    startWith(furnaceStore());
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.queryByText('Bulk change')).not.toBeInTheDocument();
  });
});
