// Shoot Trees (stage 11.5+, D47): the pistol clears 2 trees per round from row 2 onward.
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import App from '../../../App';
import { makeStore, rootReducer } from '../../store';
import { simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { getStorageLimit } from '../../selectors';
import { newSite } from './sitesSlice';
import { unlock } from '../ingredients/ingredientsSlice';
import { unlockItem } from '../research/researchSlice';
import { equip, loadAmmo } from '../player/playerThunks';
import { shootTrees, clearTrees, shootingOffered, shotCooldownTicks } from './sitesThunks';
import { treesForSite } from '../../../data/sites';
import { UI_PREFS_KEY } from '../../../hooks/useUiPref';

const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const site = (store, id) => store.getState().sites.list.find(s => s.id === id);
const wood = (store) => store.getState().ores.Wood;
const ammo = (store) => store.getState().player.ammo;
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);

// A base with row 2 found (sites 4–6 blocked by trees), Hardcore Metal Work researched.
// armed: a Pistol equipped and `magazines` loaded.
const baseWithRows = ({ rows = 2, armed = true, magazines = 1 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const extra = rows === 2 ? [4, 5, 6].map(id => newSite({ id, blocked: true })) : [];
  const store = makeStore({ ...initial, sites: { ...initial.sites, list: [...initial.sites.list, ...extra] } });
  store.dispatch(unlockItem('metalwork1'));
  ['Pistol', 'Firearm Magazine'].forEach(n => store.dispatch(unlock({ itemName: n })));
  if (armed) {
    give(store, { Pistol: 1, 'Firearm Magazine': magazines });
    store.dispatch(equip('Pistol'));
    for (let i = 0; i < magazines; i++) store.dispatch(loadAmmo('Firearm Magazine'));
  }
  return store;
};
// One shot, then let the weapon cool down.
const shoot = (store, id) => {
  store.dispatch(shootTrees(id));
  store.dispatch(simulateTicks(Math.ceil(shotCooldownTicks(store.getState()))));
};

test('offered only once row 2 exists', () => {
  const one = baseWithRows({ rows: 1 });
  expect(shootingOffered(one.getState())).toBe(false);
  one.dispatch(shootTrees(2));
  expect(site(one, 2).clearProgress).toBe(0);
  expect(ammo(one).rounds).toBe(10);
  expect(shootingOffered(baseWithRows().getState())).toBe(true);
});

test('a shot clears 2 trees, gives 2 Wood, counts as harvested, spends a round, and does not wear the Axe', () => {
  const store = baseWithRows();
  const axe = store.getState().tools.Axe.durability;
  store.dispatch(shootTrees(5));
  expect(site(store, 5).clearProgress).toBe(2);
  expect(wood(store).count).toBe(2);
  expect(wood(store).harvested).toBe(2);
  expect(ammo(store)).toEqual({ item: 'Firearm Magazine', count: 1, rounds: 9 });
  expect(store.getState().tools.Axe.durability).toBe(axe);
});

test('the Pistol cools down for 5 ticks (4 shots a second)', () => {
  const store = baseWithRows();
  expect(shotCooldownTicks(store.getState())).toBe(5);
  store.dispatch(shootTrees(5));
  store.dispatch(shootTrees(5));                  // still cooling: ignored
  expect(site(store, 5).clearProgress).toBe(2);
  store.dispatch(simulateTicks(4));
  store.dispatch(shootTrees(5));
  expect(site(store, 5).clearProgress).toBe(2);
  store.dispatch(simulateTicks(1));
  store.dispatch(shootTrees(5));
  expect(site(store, 5).clearProgress).toBe(4);
});

test('the last tree gives 1 Wood, still costs a round, and opens the site', () => {
  const store = baseWithRows();
  expect(treesForSite(1)).toBe(5);
  shoot(store, 1);
  shoot(store, 1);
  shoot(store, 1);
  expect(site(store, 1).status).toBe('empty');
  expect(site(store, 1).clearProgress).toBe(5);
  expect(wood(store).count).toBe(5);
  expect(ammo(store).rounds).toBe(7);
});

test('Wood over the cap is lost, but the shot still happens', () => {
  const store = baseWithRows();
  const cap = getStorageLimit(store.getState().storage, 'Wood');
  give(store, { Wood: cap - 1 });
  shoot(store, 5);
  expect(wood(store).count).toBe(cap);           // 1 kept, 1 lost
  shoot(store, 5);
  expect(wood(store).count).toBe(cap);           // all lost
  expect(site(store, 5).clearProgress).toBe(4);
  expect(wood(store).harvested).toBe(4);
});

test('the 10th round uses up the magazine; the next one starts full; the last empties the slot', () => {
  const store = baseWithRows({ magazines: 2 });
  for (let i = 0; i < 10; i++) shoot(store, 6);
  expect(ammo(store)).toEqual({ item: 'Firearm Magazine', count: 1, rounds: 10 });
  for (let i = 0; i < 10; i++) shoot(store, 6);
  expect(ammo(store)).toEqual({ item: null, count: 0, rounds: 0 });
  expect(site(store, 6).clearProgress).toBe(40);
  store.dispatch(shootTrees(6));
  expect(site(store, 6).clearProgress).toBe(40);
  expect(alerts(store).at(-1)).toBe('No ammo. Load Firearm Magazines to shoot trees.');
});

test('no weapon, no ammo, or the Axe at work on this site: an alert and no shot', () => {
  const unarmed = baseWithRows({ armed: false });
  unarmed.dispatch(shootTrees(5));
  expect(alerts(unarmed)).toEqual(['Equip a Pistol to shoot trees.']);
  expect(site(unarmed, 5).clearProgress).toBe(0);

  const store = baseWithRows();
  store.dispatch(clearTrees(5));
  store.dispatch(shootTrees(5));
  expect(alerts(store).at(-1)).toBe('Your Axe is already chopping this site.');
  expect(site(store, 5).clearProgress).toBe(0);
  store.dispatch(shootTrees(4));                 // another site is fine while the Axe works
  expect(site(store, 4).clearProgress).toBe(2);
});

describe('the Shoot trees button', () => {
  beforeAll(() => { window.HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.removeItem(UI_PREFS_KEY);
  });
  afterEach(() => jest.useRealTimers());

  test('not shown before row 2', () => {
    render(<Provider store={baseWithRows({ rows: 1 })}><App /></Provider>);
    expect(screen.queryByRole('button', { name: 'Shoot trees' })).not.toBeInTheDocument();
  });

  test('on every blocked site; greyed out with the reason until armed; a click fires', () => {
    const store = baseWithRows({ armed: false });
    render(<Provider store={store}><App /></Provider>);
    const buttons = screen.getAllByRole('button', { name: 'Shoot trees' });
    expect(buttons).toHaveLength(6);
    expect(buttons[4]).toBeDisabled();
    expect(buttons[4]).toHaveAttribute('title', 'Equip a Pistol to shoot trees.');

    act(() => {
      give(store, { Pistol: 1, 'Firearm Magazine': 1 });
      store.dispatch(equip('Pistol'));
      store.dispatch(loadAmmo('Firearm Magazine'));
    });
    const fifth = screen.getAllByRole('button', { name: 'Shoot trees' })[4];
    expect(fifth).toBeEnabled();
    fireEvent.click(fifth);
    expect(site(store, 5).clearProgress).toBe(2);
    expect(screen.getAllByRole('button', { name: 'Shoot trees' })[4]).toBeDisabled();   // cooling down
  });
});
