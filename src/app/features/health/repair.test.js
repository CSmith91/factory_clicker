// Repairs (stage 11.7): 50 health per click to the most damaged unit, from a 600-health
// Repair Pack; a part-used pack is kept; Repair Packs never heal the player.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { serialize } from '../../persistence';
import { setDamaged } from './healthSlice';
import { repairUnit } from './repair';
import DamageNote from '../../../Components/DamageNote';

const KEY = 'site:1|Stone Furnace';
const world = ({ packs = 2, inPack = 0, hps = [30, 100], unlocked = true } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => (s.id === 1
    ? { ...s, status: 'active', purpose: 'furnace', machineType: 'Stone Furnace', machines: 3, fuel: {}, cycle: null } : s));
  const store = makeStore({
    ...initial,
    sites: { ...initial.sites, list },
    player: { ...initial.player, repairHealth: inPack },
    ingredients: { ...initial.ingredients, 'Repair Pack': { ...initial.ingredients['Repair Pack'], count: packs, unlocked } },
  });
  store.dispatch(setDamaged({ key: KEY, hps }));
  return store;
};
const damaged = (store) => store.getState().health.damaged[KEY];
const packs = (store) => store.getState().ingredients['Repair Pack'].count;
const inPack = (store) => store.getState().player.repairHealth;

test('a click heals the most damaged unit by 50, opening a 600-health pack', () => {
  const store = world();
  store.dispatch(repairUnit('site:1', 'Stone Furnace'));
  expect(damaged(store)).toEqual([80, 100]);
  expect([packs(store), inPack(store)]).toEqual([1, 550]);
  expect(store.getState().player.health).toBe(250);            // never the player
});

test('health the unit does not need stays on the pack; a full unit leaves the list', () => {
  const store = world({ hps: [151], inPack: 600, packs: 0 });
  store.dispatch(repairUnit('site:1', 'Stone Furnace'));
  expect(damaged(store)).toBeUndefined();
  expect(inPack(store)).toBe(551);
});

test('when the pack runs out mid-click the next one is opened, so the click still heals 50', () => {
  const store = world({ hps: [30], inPack: 20, packs: 1 });
  store.dispatch(repairUnit('site:1', 'Stone Furnace'));
  expect(damaged(store)).toEqual([80]);
  expect([packs(store), inPack(store)]).toEqual([0, 570]);
});

test('the last bit of the last pack heals what it can', () => {
  const store = world({ hps: [30], inPack: 20, packs: 0 });
  store.dispatch(repairUnit('site:1', 'Stone Furnace'));
  expect(damaged(store)).toEqual([50]);
  expect(inPack(store)).toBe(0);
});

test('no Repair Packs: an alert and nothing changes', () => {
  const store = world({ packs: 0 });
  store.dispatch(repairUnit('site:1', 'Stone Furnace'));
  expect(damaged(store)).toEqual([30, 100]);
  expect(store.getState().notifications.messages.map(m => m.text)).toContain('No Repair Packs. Craft some to repair machines.');
});

test('the part-used pack is saved', () => {
  const store = world({ inPack: 321 });
  expect(serialize(store.getState()).player.repairHealth).toBe(321);
});

test('the damage note has a Repair button once Repair Packs are unlocked', () => {
  const locked = world({ unlocked: false });
  const { unmount } = render(<Provider store={locked}><DamageNote loc="site:1" type="Stone Furnace" placed={3} /></Provider>);
  expect(screen.queryByRole('button', { name: 'Repair Stone Furnace' })).not.toBeInTheDocument();
  unmount();
  const store = world();
  render(<Provider store={store}><DamageNote loc="site:1" type="Stone Furnace" placed={3} /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Repair Stone Furnace' }));
  expect(damaged(store)).toEqual([80, 100]);
});

test('with no packs the Repair button is greyed out and says why', () => {
  const store = world({ packs: 0 });
  render(<Provider store={store}><DamageNote loc="site:1" type="Stone Furnace" placed={3} /></Provider>);
  const button = screen.getByRole('button', { name: 'Repair Stone Furnace' });
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute('title', 'No Repair Packs. Craft some to repair machines.');
});
