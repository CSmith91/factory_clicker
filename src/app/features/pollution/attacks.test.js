// Attack waves (Phase 11 stage 11.4, D44). Harmless: an alert only, until 11.6.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { gameTick } from '../game/gameSlice';
import { serialize } from '../../persistence';
import { unlockItem } from '../research/researchSlice';
import { addPollution } from './pollutionSlice';
import { checkAttack, pickTarget, nextWaveSize, waveCost, attackTargets } from './attacks';
import { maxWaveSize } from '../../../data/enemies';
import PollutionScreen from '../../../Components/PollutionScreen';

const CYCLE = { work: 0 };
// `cleared` sites cleared; site 1 a working furnace site with `furnaces` Stone Furnaces;
// optional Burner Drills on the Stone patch. Pool `pool`, Gears researched unless `tutorial`.
const world = ({ cleared = 3, furnaces = 1, drills = 0, pool = 0, tutorial = false } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => {
    if (s.id === 1) return { ...s, status: 'active', purpose: 'furnace', machineType: 'Stone Furnace', machines: furnaces, cycle: CYCLE };
    return { ...s, status: s.id <= cleared ? 'empty' : 'blocked' };
  });
  const store = makeStore({
    ...initial,
    sites: { ...initial.sites, list },
    drills: drills ? { Stone: { 'Burner Drill': { machines: drills, fuel: {}, cycle: CYCLE } } } : {},
  });
  if (!tutorial) store.dispatch(unlockItem('craft1'));
  if (pool) store.dispatch(addPollution(pool));
  return store;
};
const p = (store) => store.getState().pollution;
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);

afterEach(() => jest.restoreAllMocks());

test('the biggest wave is (sites cleared) squared, capped at 50', () => {
  expect([1, 2, 3, 5, 7, 8, 20].map(maxWaveSize)).toEqual([1, 4, 9, 25, 49, 50, 50]);
  expect(nextWaveSize(world({ cleared: 3 }).getState())).toBe(9);
  expect(waveCost(9)).toBe(36);
});

test('a full wave sets off only when the pool can buy it, taking 4 per biter', () => {
  const store = world({ cleared: 3, pool: 35 });
  store.dispatch(checkAttack());
  expect(p(store).attacks).toBe(0);                 // 35 < 36: waits
  store.dispatch(addPollution(15));                 // 50
  store.dispatch(checkAttack());
  expect(p(store)).toMatchObject({ attacks: 1, pool: 14, lastAttack: { biters: 9, loc: 'site:1', where: 'Site #1' } });
  expect(alerts(store)).toContain('Attack! 9 small biters attacked Site #1.');
});

test('no waves before the Gears research, even with a big pool', () => {
  const store = world({ tutorial: true, pool: 1000 });
  store.dispatch(checkAttack());
  expect(p(store).attacks).toBe(0);
  store.dispatch(unlockItem('craft1'));
  store.dispatch(checkAttack());
  expect(p(store).attacks).toBe(1);
});

test('waves are at least 60 s of game time apart', () => {
  const store = world({ cleared: 1, furnaces: 1, pool: 1000 });   // 1 site: waves of 1 biter
  const tick = (n) => { for (let i = 0; i < n; i++) { store.dispatch(gameTick()); store.dispatch(checkAttack()); } };
  store.dispatch(checkAttack());
  expect(p(store).attacks).toBe(1);
  tick(20 * 60 - 1);
  expect(p(store).attacks).toBe(1);                // 59.95 s later: still cooling down
  tick(1);
  expect(p(store).attacks).toBe(2);
});

test('a wave needs something polluting to attack', () => {
  const store = world({ furnaces: 1, pool: 1000 });
  const sites = store.getState().sites.list;
  expect(attackTargets(store.getState())).toHaveLength(1);
  const idle = makeStore({ ...store.getState(), sites: { ...store.getState().sites, list: sites.map(s => ({ ...s, cycle: null })) } });
  idle.dispatch(checkAttack());
  expect(p(idle).attacks).toBe(0);
});

test('the target is weighted by pollution: a 24/min patch beats a 2/min site 12 to 1', () => {
  const targets = attackTargets(world({ furnaces: 1, drills: 2 }).getState());
  expect(targets.map(t => [t.loc, t.perMinute])).toEqual([['site:1', 2], ['patch:Stone', 24]]);
  expect(pickTarget(targets, 0).loc).toBe('site:1');
  expect(pickTarget(targets, 1.9 / 26).loc).toBe('site:1');
  expect(pickTarget(targets, 2.1 / 26).loc).toBe('patch:Stone');
  expect(pickTarget(targets, 0.999).loc).toBe('patch:Stone');
  const store = world({ furnaces: 1, drills: 2, pool: 100 });
  jest.spyOn(Math, 'random').mockReturnValue(0.5);
  store.dispatch(checkAttack());
  expect(p(store).lastAttack.where).toBe('Stone patch');
});

test('the last attack is saved', () => {
  const store = world({ pool: 100 });
  store.dispatch(checkAttack());
  expect(serialize(store.getState()).pollution).toMatchObject({ attacks: 1, lastAttack: { biters: 9 } });
});

test('the screen says when the next wave comes, and shows the last one', () => {
  const store = world({ tutorial: true });
  const { unmount } = render(<Provider store={store}><PollutionScreen /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: /^Pollution/ }));
  expect(screen.getByLabelText('Next wave')).toHaveTextContent('Attacks can begin once the Gears research is done.');
  unmount();

  const ready = world({ pool: 10 });
  render(<Provider store={ready}><PollutionScreen /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: /^Pollution/ }));
  expect(screen.getByLabelText('Next wave')).toHaveTextContent('A wave of 9 small biters comes when the pool reaches 36.');
});
