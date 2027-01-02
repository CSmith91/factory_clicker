// The approach (D53 step 4): approaching (badge only) -> closing in (turrets fire) -> the walls
// -> inside (turrets attacked first). The "Attack!" alert waits for the first damage.
// Since step 5 each enemy closes in on its own; the panel's status sums the swarm up.
import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { gameTick } from '../game/gameSlice';
import { changeInventory } from '../../inventory';
import { addSwarm, updateSwarm } from './swarmsSlice';
import { advanceSwarms, closingSeconds, pickUnit, fightBack, turretRoundsThisTick, swarmStatus } from './swarms';
import { migrations } from '../../persistence';
import { placedUnits } from '../health/health';
import { addDefence, loadTurretAmmo } from '../defences/defencesThunks';
import { defencesAt, placedDefence } from '../defences/defencesSlice';
import { APPROACH_SECONDS } from '../../../data/enemies';
import SwarmBadge from '../../../Components/SwarmBadge';
import { AttackButton } from '../../../Components/SwarmPanel';

const WALL = 'Stone Wall';
const TURRET = 'Gun Turret';
const MAG = 'Firearm Magazine';
const SITE = 'site:1';

const world = (swarms) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => (s.id === 1
    ? { ...s, status: 'active', purpose: 'furnace', machineType: 'Stone Furnace', machines: 1, fuel: {}, cycle: { work: 0 } }
    : { ...s, status: s.id <= 3 ? 'empty' : 'blocked' }));
  return makeStore({
    ...initial,
    sites: { ...initial.sites, list },
    ingredients: { ...initial.ingredients, 'Stone Furnace': { ...initial.ingredients['Stone Furnace'], count: 1, idleCount: 0 } },
    ...(swarms ? { swarms } : {}),
  });
};
const place = (store, type, n) => {
  changeInventory(store.dispatch, type, n);
  for (let i = 0; i < n; i++) store.dispatch(addDefence(SITE, type));
};
const step = (store, n = 1) => {
  for (let i = 0; i < n; i++) {
    store.dispatch(gameTick());
    store.dispatch(advanceSwarms());
  }
};
const swarm = (store) => store.getState().swarms.list[0];
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);
const wave = (store, biters = [15], enemy = 'Small Biter') =>
  store.dispatch(addSwarm({ enemy, biters, loc: SITE, where: 'Site #1', approachTicks: APPROACH_SECONDS * 20 }));
const hps = (store) => swarm(store).enemies.map(e => e.hp);
const status = (store) => swarmStatus(store.getState(), swarm(store));
// A swarm already past the approach: each enemy closeTicks from arriving, wallsAhead layers out
const at = (store, { closeTicks = 0, wallsAhead = 0 }, biters = [15], enemy = 'Small Biter') => {
  store.dispatch(addSwarm({ enemy, biters, loc: SITE, where: 'Site #1' }));
  const enemies = swarm(store).enemies.map(e => ({ ...e, closeTicks }));
  store.dispatch(updateSwarm({ id: swarm(store).id, changes: { started: false, wallsAhead, enemies } }));
};

beforeEach(() => jest.spyOn(Math, 'random').mockReturnValue(0));
afterEach(() => jest.restoreAllMocks());

test('approaching: a badge only, no alert or panel; then it closes in and the first bite sends the alert', () => {
  const store = world();
  wave(store);
  render(<Provider store={store}><SwarmBadge loc={SITE} /><AttackButton /></Provider>);
  expect(screen.getByRole('status', { name: '1 small biter approaching' })).toHaveTextContent('Swarm approaching');
  expect(screen.queryByRole('button', { name: 'Attack' })).not.toBeInTheDocument();
  expect(store.getState().swarms.panelOpen).toBe(false);

  step(store, 200);
  expect(swarm(store)).toMatchObject({ phase: 'engaged', enemies: [{ closeTicks: 30 }] });   // 17.5 tiles at 12 tiles/s
  expect(status(store)).toBe('Closing in');
  step(store, 29);
  expect(alerts(store)).toEqual([]);
  act(() => step(store, 1));                                                 // in range, no walls: it bites
  expect(status(store)).toBe('Inside');
  expect(alerts(store)).toContain('Attack! 1 small biter attacked Site #1.');
  expect(store.getState().swarms.panelOpen).toBe(true);
  expect(screen.getByRole('status', { name: '1 small biter attacking' })).toHaveTextContent('1');
});

test('Fight Back waits until the approach is over', () => {
  const store = world();
  wave(store);
  store.dispatch(fightBack(1));
  expect(alerts(store)).toContain('The biters are still on their way to Site #1.');
  expect(hps(store)).toEqual([15]);
});

test('a partial outer wall layer adds its share of 0.5 s to closing in', () => {
  const store = world();
  expect(closingSeconds(store.getState(), SITE, 'Small Biter')).toBeCloseTo(17.5 / 12);
  place(store, WALL, 80);
  expect(closingSeconds(store.getState(), SITE, 'Small Biter')).toBeCloseTo(17.5 / 12 + 0.4);
});

describe('turrets', () => {
  test('each fires 10 rounds a second, spread over the ticks', () => {
    const total = (turrets) => Array.from({ length: 20 }, (_, i) => turretRoundsThisTick(turrets, i + 1)).reduce((a, b) => a + b);
    expect([total(1), total(3)]).toEqual([10, 30]);
  });

  test('they shoot the weakest enemy first, spend the place\'s ammo, and can win before any damage', () => {
    const store = world();
    place(store, TURRET, 1);
    changeInventory(store.dispatch, MAG, 1);
    store.dispatch(loadTurretAmmo(SITE, MAG));
    at(store, { closeTicks: 1000 }, [15, 10]);

    step(store, 2);                                                          // one round, at the 10
    expect(hps(store)[0]).toBe(15);
    expect(hps(store)[1]).toBeCloseTo(5.06);                        // 10 + 0.03 regen, -5, + 0.03
    step(store, 40);
    expect(store.getState().swarms.list).toEqual([]);
    expect(alerts(store)).toContain('Your turrets killed the swarm at Site #1.');
    expect(alerts(store).some(a => a.startsWith('Attack!'))).toBe(false);
    expect(defencesAt(store.getState(), SITE).ammo).toMatchObject({ item: MAG, count: 1 });
    expect(defencesAt(store.getState(), SITE).ammo.rounds).toBeLessThan(10);
  });

  test('not while the swarm is still approaching, and not without ammo', () => {
    const store = world();
    place(store, TURRET, 1);
    changeInventory(store.dispatch, MAG, 1);
    store.dispatch(loadTurretAmmo(SITE, MAG));
    wave(store, [15]);
    step(store, 10);
    expect(hps(store)).toEqual([15]);
    expect(defencesAt(store.getState(), SITE).ammo.rounds).toBe(10);
  });

  test('inside, the biters attack turrets before anything else', () => {
    const store = world();
    place(store, TURRET, 1);
    const placed = placedUnits(store.getState());
    for (const roll of [0, 0.5, 0.99]) expect(pickUnit(store.getState(), SITE, placed, roll).type).toBe(TURRET);
  });
});

describe('walls', () => {
  test('a complete layer holds them until one wall falls; then they are inside', () => {
    const store = world();
    place(store, WALL, 100);
    at(store, { wallsAhead: 1 }, Array(50).fill(15));
    step(store);
    expect(alerts(store)).toContain('Attack! 50 small biters attacked Site #1.');   // hitting a wall counts
    expect(swarm(store).wallTarget.type).toBe(WALL);
    expect(status(store)).toBe('At the walls');
    expect(store.getState().sites.list[0].machines).toBe(1);

    step(store, 26);   // 350 HP at 50 x 3.2 (7 after the wall's 3 flat, 20%) x 1.71 a second
    expect(placedDefence(store.getState(), SITE, WALL)).toBe(99);
    expect(alerts(store)).toContain('The biters broke through a wall layer at Site #1.');
    expect(store.getState().ghosts.byLoc[SITE].lost[WALL]).toBe(1);
    expect(swarm(store).wallsAhead).toBe(0);
    expect(status(store)).toBe('Inside');
  });

  test('two layers: losing the outer one leaves the inner one to break', () => {
    const store = world();
    place(store, WALL, 210);
    at(store, { wallsAhead: 2 }, Array(50).fill(15));
    step(store, 27);
    expect(swarm(store).wallsAhead).toBe(1);
    expect(status(store)).toBe('At the walls');
    step(store, 27);
    expect(swarm(store).wallsAhead).toBe(0);
    expect(placedDefence(store.getState(), SITE, WALL)).toBe(208);
  });

  test('range over 12 fires over one complete layer, but not two (Small Spitter, range 13)', () => {
    const one = world();
    place(one, WALL, 100);
    at(one, { wallsAhead: 1 }, [10], 'Small Spitter');
    step(one);
    expect(status(one)).toBe('Inside');
    expect(swarm(one).target).toMatchObject({ type: 'Stone Furnace' });
    expect(placedDefence(one.getState(), SITE, WALL)).toBe(100);

    const two = world();
    place(two, WALL, 210);
    at(two, { wallsAhead: 2 }, [10], 'Small Spitter');
    step(two);
    expect(status(two)).toBe('At the walls');
    expect(swarm(two).wallTarget).toMatchObject({ type: WALL });
  });

  test('a mixed swarm: spitters fire over one layer while the biters are held at it', () => {
    const store = world();
    place(store, WALL, 100);
    store.dispatch(addSwarm({ enemies: { 'Small Biter': 10, 'Small Spitter': 2 }, loc: SITE, where: 'Site #1',
      approachTicks: APPROACH_SECONDS * 20 }));
    const damaged = (type) => store.getState().health.damaged[`${SITE}|${type}`];
    const closing = (type) => swarm(store).enemies.filter(e => e.type === type).map(e => e.closeTicks);

    step(store, 200);                                          // the approach is over: each closes in at its own pace
    expect(swarm(store).wallsAhead).toBe(1);
    expect(closing('Small Biter')).toEqual(Array(10).fill(30));
    expect(closing('Small Spitter')).toEqual([9, 9]);         // range 13: it stops 5 tiles out, sooner

    step(store, 9);                                            // the spitters are in range; the biters are not
    expect(damaged('Stone Furnace')[0]).toBeLessThan(200);     // acid over the wall
    expect(damaged(WALL)).toBeUndefined();
    expect(alerts(store)).toContain('Attack! 10 small biters and 2 small spitters attacked Site #1.');

    step(store, 21);                                           // the biters reach the wall and are held there
    expect(damaged(WALL)[0]).toBeLessThan(350);
    const furnace = damaged('Stone Furnace')[0];
    step(store);
    expect(damaged('Stone Furnace')[0]).toBeLessThan(furnace); // the spitters keep firing meanwhile
    expect(placedDefence(store.getState(), SITE, WALL)).toBe(100);
    expect(swarm(store).wallsAhead).toBe(1);
  });
});

test('a swarm saved before the approach existed counts as inside and attacking', () => {
  const old = { id: 1, enemy: 'Small Biter', biters: [15], loc: SITE, where: 'Site #1', target: null, lingerTicks: null };
  const { swarms } = migrations[5]({ swarms: { list: [old], nextId: 2, panelOpen: true } });
  expect(swarms.list[0]).toMatchObject({ phase: 'engaged', enemies: [{ type: 'Small Biter', hp: 15, closeTicks: 0 }] });
  const store = world(swarms);
  step(store);
  expect(swarm(store).target).toMatchObject({ type: 'Stone Furnace' });
  expect(alerts(store).some(a => a.startsWith('Attack!'))).toBe(false);   // it had its alert long ago
});
