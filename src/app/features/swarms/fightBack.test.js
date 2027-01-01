// Fight Back and the swarm panel (stage 11.6d, D48): shoot a swarm like Shoot Trees (same
// weapon, ammo and cooldown), weakest biter first; biters regenerate 0.6/s.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { addSwarm } from './swarmsSlice';
import { fightBack, advanceSwarms } from './swarms';
import { advanceShotCooldown } from '../sites/sitesThunks';
import SwarmPanel, { AttackButton } from '../../../Components/SwarmPanel';

const world = ({ armed = true, magazines = 2 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const store = makeStore({
    ...initial,
    player: {
      ...initial.player,
      weapon: armed ? 'Pistol' : null,
      ammo: magazines ? { item: 'Firearm Magazine', count: magazines, rounds: 10 } : initial.player.ammo,
    },
  });
  return store;
};
const attack = (store, biters, loc = 'site:1', where = 'Site #1') =>
  store.dispatch(addSwarm({ enemy: 'Small Biter', biters, loc, where }));
const swarms = (store) => store.getState().swarms;
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);

test('each round hits the weakest biter for 5 (Firearm Magazine), spending a round and the cooldown', () => {
  const store = world();
  attack(store, [15, 7, 15]);
  store.dispatch(fightBack(1));
  expect(swarms(store).list[0].enemies.map(e => e.hp)).toEqual([15, 2, 15]);
  expect(store.getState().player).toMatchObject({ shotCooldown: 5, ammo: { count: 2, rounds: 9 } });
  store.dispatch(fightBack(1));                                  // still cooling down: nothing
  expect(swarms(store).list[0].enemies.map(e => e.hp)).toEqual([15, 2, 15]);
  for (let i = 0; i < 5; i++) store.dispatch(advanceShotCooldown());
  store.dispatch(fightBack(1));
  expect(swarms(store).list[0].enemies.map(e => e.hp)).toEqual([15, 15]);        // that biter died
});

test('killing the last biter ends the swarm, with one alert, and closes the panel', () => {
  const store = world();
  attack(store, [3]);
  expect(swarms(store).panelOpen).toBe(true);
  store.dispatch(fightBack(1));
  expect(swarms(store).list).toEqual([]);
  expect(swarms(store).panelOpen).toBe(false);
  expect(alerts(store)).toContain('You killed the swarm at Site #1.');
});

test('no pistol or no ammo: the same messages as Shoot Trees, for fighting back', () => {
  const unarmed = world({ armed: false });
  attack(unarmed, [15]);
  unarmed.dispatch(fightBack(1));
  expect(alerts(unarmed)).toContain('Equip a Pistol to fight back.');
  const empty = world({ magazines: 0 });
  attack(empty, [15]);
  empty.dispatch(fightBack(1));
  expect(alerts(empty)).toContain('No ammo. Load Firearm Magazines to fight back.');
  expect(swarms(empty).list[0].enemies.map(e => e.hp)).toEqual([15]);
});

test('biters regenerate 0.6 HP a second (Factorio), up to full health', () => {
  const store = world();
  attack(store, [10, 14.9, 15]);
  for (let i = 0; i < 20; i++) store.dispatch(advanceSwarms());
  const [a, b, c] = swarms(store).list[0].enemies.map(e => e.hp);
  expect(a).toBeCloseTo(10.6);
  expect([b, c]).toEqual([15, 15]);
});

test('the panel lists each swarm; the Attack button hides and shows it', () => {
  const store = world({ armed: false });
  attack(store, Array(9).fill(15));
  attack(store, [15, 5], 'patch:Stone', 'Stone patch');
  render(<Provider store={store}><AttackButton /><SwarmPanel /></Provider>);
  expect(screen.getByText('Under attack')).toBeInTheDocument();
  expect(screen.getByText('9 Small Biters')).toBeInTheDocument();
  expect(screen.getByText('Health 135 / 135 · Inside')).toBeInTheDocument();
  expect(screen.getByText('Health 20 / 30 · Inside')).toBeInTheDocument();
  const fight = screen.getAllByRole('button', { name: 'Fight back' });
  expect(fight).toHaveLength(2);
  expect(fight[0]).toBeDisabled();
  expect(fight[0]).toHaveAttribute('title', 'Equip a Pistol to fight back.');
  const button = screen.getByRole('button', { name: 'Attack' });
  expect(button).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(button);
  expect(screen.queryByText('Under attack')).not.toBeInTheDocument();
  fireEvent.click(button);
  expect(screen.getByText('Under attack')).toBeInTheDocument();
});

test('no swarm, no Attack button', () => {
  const store = world();
  render(<Provider store={store}><AttackButton /><SwarmPanel /></Provider>);
  expect(screen.queryByRole('button', { name: 'Attack' })).not.toBeInTheDocument();
});
