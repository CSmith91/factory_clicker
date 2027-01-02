// Attack waves (Phase 11 stage 11.4, D44). Harmless: an alert only, until 11.6.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { gameTick } from '../game/gameSlice';
import { serialize } from '../../persistence';
import { unlockItem } from '../research/researchSlice';
import { addPollution, markArmed } from './pollutionSlice';
import { incrementIngredientCount } from '../ingredients/ingredientsSlice';
import { checkAttack, pickTarget, nextWaveSize, waveCost, poolForWave, attackTargets } from './attacks';
import { waveSize, ATTACK_REACH_POLLUTION, ATTACK_COOLDOWN_SECONDS } from '../../../data/enemies';
import PollutionScreen from '../../../Components/PollutionScreen';

const CYCLE = { work: 0 };
// `cleared` sites cleared; site 1 a working furnace site with `furnaces` Stone Furnaces;
// optional Burner Drills on the Stone patch. Pool `pool`, evolution `evolution`; armed
// (a Pistol owned, so attacks can begin) unless `tutorial`.
const world = ({ cleared = 3, furnaces = 1, drills = 0, pool = 0, evolution = 0, tutorial = false } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => {
    if (s.id === 1) return { ...s, status: 'active', purpose: 'furnace', machineType: 'Stone Furnace', machines: furnaces, cycle: CYCLE };
    return { ...s, status: s.id <= cleared ? 'empty' : 'blocked' };
  });
  const store = makeStore({
    ...initial,
    sites: { ...initial.sites, list },
    pollution: { ...initial.pollution, evolution },
    drills: drills ? { Stone: { 'Burner Drill': { machines: drills, fuel: {}, cycle: CYCLE } } } : {},
  });
  if (!tutorial) store.dispatch(markArmed());
  if (pool) store.dispatch(addPollution(pool));
  return store;
};
const p = (store) => store.getState().pollution;
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);

afterEach(() => jest.restoreAllMocks());

test('a wave is 1 + evolution x 100 biters, rounded down, capped at 50; sites cleared no longer matter', () => {
  expect([0, 0.0099, 0.01, 0.05, 0.1, 0.49, 0.9].map(waveSize)).toEqual([1, 1, 2, 6, 11, 50, 50]);
  expect(nextWaveSize(world({ cleared: 3, evolution: 0.02 }).getState())).toBe(3);
  expect(nextWaveSize(world({ cleared: 1, evolution: 0.02 }).getState())).toBe(3);
  expect(waveCost({ 'Small Biter': 3 })).toBe(12);
  expect(ATTACK_REACH_POLLUTION).toBe(300);
  expect(poolForWave({ 'Small Biter': 3 })).toBe(312);   // the reach to the nests, then 4 per biter
});

test('the pollution must reach the nests: a full wave needs the reach plus 4 per biter, and spends only the 4s', () => {
  const store = world({ evolution: 0.02, pool: 311 });
  store.dispatch(checkAttack());
  expect(p(store).attacks).toBe(0);                 // 311 < 312: waits
  store.dispatch(addPollution(19));                 // 330
  store.dispatch(checkAttack());
  expect(p(store)).toMatchObject({ attacks: 1, pool: 318, lastAttack: { biters: 3, loc: 'site:1', where: 'Site #1' } });
  expect(alerts(store)).not.toContain('Attack! 3 small biters attacked Site #1.');   // D53: it approaches first
  expect(store.getState().swarms.list[0]).toMatchObject({ phase: 'approaching', approachTicks: 200, started: false });
});

test('no waves until the player owns a weapon (the first Pistol), even with a big pool; then for good', () => {
  const store = world({ tutorial: true, pool: 1000 });
  store.dispatch(unlockItem('craft1'));             // Gears no longer starts them
  store.dispatch(checkAttack());
  expect(p(store)).toMatchObject({ attacks: 0, armed: false });
  store.dispatch(incrementIngredientCount({ itemName: 'Pistol', amount: 1 }));
  store.dispatch(checkAttack());                    // this tick notices the Pistol...
  expect(p(store)).toMatchObject({ attacks: 0, armed: true });
  store.dispatch(checkAttack());                    // ...and waves can come from the next
  expect(p(store).attacks).toBe(1);
  expect(serialize(store.getState()).pollution.armed).toBe(true);   // saved: losing the Pistol won't stop them
});

test('waves are at least the cooldown (ATTACK_COOLDOWN_SECONDS) of game time apart', () => {
  const store = world({ cleared: 1, furnaces: 1, pool: 1000 });   // 1 site: waves of 1 biter
  const tick = (n) => { for (let i = 0; i < n; i++) { store.dispatch(gameTick()); store.dispatch(checkAttack()); } };
  store.dispatch(checkAttack());
  expect(p(store).attacks).toBe(1);
  tick(20 * ATTACK_COOLDOWN_SECONDS - 1);
  expect(p(store).attacks).toBe(1);                // one tick short: still cooling down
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
  const store = world({ furnaces: 1, drills: 2, pool: 400 });
  jest.spyOn(Math, 'random').mockReturnValue(0.5);
  store.dispatch(checkAttack());
  expect(p(store).lastAttack.where).toBe('Stone patch');
});

test('the last attack is saved', () => {
  const store = world({ pool: 400 });
  store.dispatch(checkAttack());
  expect(serialize(store.getState()).pollution).toMatchObject({ attacks: 1, lastAttack: { biters: 1 } });
});

test('the screen says when the next wave comes, and shows the last one', () => {
  const store = world({ tutorial: true });
  const { unmount } = render(<Provider store={store}><PollutionScreen /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: /^Pollution/ }));
  expect(screen.getByLabelText('Next wave')).toHaveTextContent('Attacks can begin once you have crafted your first Pistol.');
  unmount();

  const ready = world({ pool: 10 });
  ready.dispatch(checkAttack());                    // rolls the next wave (D53 step 5)
  render(<Provider store={ready}><PollutionScreen /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: /^Pollution/ }));
  expect(screen.getByLabelText('Next wave')).toHaveTextContent('A wave of 1 small biter comes when the pool reaches 304: the pollution has to reach the nests first.');
});
