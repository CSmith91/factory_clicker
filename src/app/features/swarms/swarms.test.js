// Swarms (stage 11.6b, D48): a wave stays, attacks one unit at a time, destroys at 0 HP,
// lingers 60 s on a wiped location, then moves on (or leaves).
import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { serialize } from '../../persistence';
import { addPollution, markArmed } from '../pollution/pollutionSlice';
import { checkAttack } from '../pollution/attacks';
import { placeMachine } from '../sites/sitesSlice';
import { setDamaged } from '../health/healthSlice';
import { addSwarm } from './swarmsSlice';
import { advanceSwarms, damagePerTick } from './swarms';
import { removeMachineFromSite } from '../sites/sitesThunks';
import SwarmBadge from '../../../Components/SwarmBadge';

const CYCLE = { work: 0 };
const world = ({ furnaces = 1, fuel = {}, drills = 0 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => {
    if (s.id === 1) return { ...s, status: 'active', purpose: 'furnace', machineType: 'Stone Furnace', machines: furnaces, fuel, cycle: CYCLE };
    return { ...s, status: s.id <= 3 ? 'empty' : 'blocked' };
  });
  return makeStore({
    ...initial,
    sites: { ...initial.sites, list },
    ingredients: { ...initial.ingredients, 'Stone Furnace': { ...initial.ingredients['Stone Furnace'], count: furnaces, idleCount: 0 } },
    drills: drills ? { Stone: { 'Burner Drill': { machines: drills, fuel: {}, cycle: CYCLE } } } : {},
  });
};
const swarm = (store) => store.getState().swarms.list[0];
const site1 = (store) => store.getState().sites.list.find(s => s.id === 1);
const damaged = (store) => store.getState().health.damaged;
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);
const attack = (store, biters = 1) =>
  store.dispatch(addSwarm({ enemy: 'Small Biter', biters: Array(biters).fill(15), loc: 'site:1', where: 'Site #1' }));

beforeEach(() => jest.spyOn(Math, 'random').mockReturnValue(0));
afterEach(() => jest.restoreAllMocks());

test('an attack wave stays as a swarm of full-health biters on its target', () => {
  const store = world();
  store.dispatch(markArmed());
  store.dispatch(addPollution(400));
  store.dispatch(checkAttack());
  expect(swarm(store)).toMatchObject({ id: 1, loc: 'site:1', where: 'Site #1', target: null, lingerTicks: null });
  expect(swarm(store).enemies).toEqual([{ type: 'Small Biter', hp: 15, closeTicks: 0 }]);   // evolution 0: a wave of 1
});

test('a swarm hits one unit at 7 x 1.71 per second per biter (Factorio)', () => {
  const store = world({ furnaces: 2 });
  attack(store, 2);
  expect(damagePerTick(swarm(store))).toBeCloseTo(2 * 7 * 1.71 / 20);
  store.dispatch(advanceSwarms());
  store.dispatch(advanceSwarms());
  const hp = 200 - 4 * 7 * 1.71 / 20;
  expect(damaged(store)['site:1|Stone Furnace']).toHaveLength(1);        // the same furnace, twice
  expect(damaged(store)['site:1|Stone Furnace'][0]).toBeCloseTo(hp);
  expect(swarm(store).target).toMatchObject({ type: 'Stone Furnace' });
});

test('at 0 HP the unit is destroyed: owned count down, nothing refunded, one alert', () => {
  const store = world({ furnaces: 2, fuel: { Coal: 20 } });
  store.dispatch(setDamaged({ key: 'site:1|Stone Furnace', hps: [0.5] }));
  const coal = store.getState().ores.Coal?.count ?? store.getState().ingredients.Coal?.count;
  attack(store);
  store.dispatch(advanceSwarms());
  expect(site1(store)).toMatchObject({ machines: 1, fuel: { Coal: 10 } });   // excess fuel lost
  expect(store.getState().ingredients['Stone Furnace']).toMatchObject({ count: 1, idleCount: 0 });
  expect(store.getState().ores.Coal?.count ?? store.getState().ingredients.Coal?.count).toBe(coal);
  expect(damaged(store)['site:1|Stone Furnace']).toBeUndefined();
  expect(swarm(store).target).toBeNull();
  expect(alerts(store)).toContain('A Stone Furnace at Site #1 was destroyed.');
});

test('a hand removal in destroy mode refunds nothing; a normal one still does', () => {
  const store = world({ furnaces: 2 });
  store.dispatch(removeMachineFromSite(1));
  expect(store.getState().ingredients['Stone Furnace']).toMatchObject({ count: 2, idleCount: 1 });
  store.dispatch(removeMachineFromSite(1, { destroy: true }));
  expect(store.getState().ingredients['Stone Furnace']).toMatchObject({ count: 1, idleCount: 1 });
});

test('a wiped site: the swarm lingers 60 s and attacks anything placed meanwhile', () => {
  const store = world({ furnaces: 0 });
  attack(store);
  store.dispatch(advanceSwarms());
  expect(swarm(store).lingerTicks).toBe(1200);
  store.dispatch(advanceSwarms());
  expect(swarm(store).lingerTicks).toBe(1199);
  store.dispatch(placeMachine(1));
  store.dispatch(advanceSwarms());
  expect(swarm(store).target).toMatchObject({ type: 'Stone Furnace' });
  expect(swarm(store).lingerTicks).toBe(1199);                       // the countdown waits
});

test('after lingering it moves to a location with something to attack', () => {
  const store = world({ furnaces: 0, drills: 2 });
  attack(store);
  for (let i = 0; i <= 1200; i++) store.dispatch(advanceSwarms());
  expect(swarm(store)).toMatchObject({ loc: 'patch:Stone', where: 'Stone patch', lingerTicks: null });
  expect(alerts(store)).toContain('The biters moved on from Site #1 to Stone patch.');
});

test('with nothing left anywhere, the swarm leaves', () => {
  const store = world({ furnaces: 0 });
  attack(store);
  for (let i = 0; i <= 1200; i++) store.dispatch(advanceSwarms());
  expect(store.getState().swarms.list).toEqual([]);
  expect(alerts(store)).toContain('The biters left Site #1: there is nothing left to attack.');
});

test('swarms are saved', () => {
  const store = world();
  attack(store, 3);
  expect(serialize(store.getState()).swarms.list[0].enemies.map(e => e.hp)).toEqual([15, 15, 15]);
});

test('the badge shows each swarm on its location', () => {
  const store = world();
  attack(store, 9);
  render(<Provider store={store}><SwarmBadge loc="site:1" /><SwarmBadge loc="site:2" /></Provider>);
  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByLabelText('9 small biters attacking')).toHaveTextContent('9');
});
