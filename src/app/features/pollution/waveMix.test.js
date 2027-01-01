// The wave mix (D53 step 5): Factorio 1.1.110's spawn weights by evolution, half from each
// nest type; rolled ahead; each enemy costs its own pollution. Swarms mix enemy types, and
// each enemy closes in at its own speed and attacks at its own range.
import { makeStore, rootReducer } from '../../store';
import { gameTick } from '../game/gameSlice';
import { changeInventory } from '../../inventory';
import { addPollution, markArmed, raiseEvolution } from './pollutionSlice';
import { checkAttack, nextWave, poolForWave } from './attacks';
import { weightAt, spawnOdds, rollWave, waveCost, describeEnemies } from './waveMix';
import { addSwarm } from '../swarms/swarmsSlice';
import { advanceSwarms, swarmStatus, closingSeconds } from '../swarms/swarms';
import { addDefence } from '../defences/defencesThunks';
import { ENEMY_DEFS } from '../../../data/enemies';

const SITE = 'site:1';
const world = ({ evolution = 0, pool = 0 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => (s.id === 1
    ? { ...s, status: 'active', purpose: 'furnace', machineType: 'Stone Furnace', machines: 1, fuel: { Wood: 5 }, cycle: { work: 0 } }
    : { ...s, status: s.id <= 3 ? 'empty' : 'blocked' }));
  const store = makeStore({
    ...initial,
    sites: { ...initial.sites, list },
    ingredients: { ...initial.ingredients, 'Stone Furnace': { ...initial.ingredients['Stone Furnace'], count: 1, idleCount: 0 } },
  });
  store.dispatch(markArmed());
  if (evolution) store.dispatch(raiseEvolution({ source: 'time', amount: evolution }));
  if (pool) store.dispatch(addPollution(pool));
  return store;
};
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);
const step = (store, n = 1) => {
  for (let i = 0; i < n; i++) {
    store.dispatch(gameTick());
    store.dispatch(advanceSwarms());
  }
};

afterEach(() => jest.restoreAllMocks());

describe('the odds (Factorio 1.1.110 spawn weights, accepted D25)', () => {
  test('straight lines between points, flat before the first and after the last', () => {
    const medium = [[0.2, 0], [0.6, 0.3], [0.7, 0.1]];
    expect([0, 0.2, 0.4, 0.6, 0.65, 0.7, 1].map(e => weightAt(medium, e)))
      .toEqual([0, 0, expect.closeTo(0.15), expect.closeTo(0.3), expect.closeTo(0.2), expect.closeTo(0.1), expect.closeTo(0.1)]);
  });

  test('evolution 0: all small biters; 0.3: small and medium biters and small spitters', () => {
    expect(spawnOdds(0)).toEqual({ 'Small Biter': 1 });
    const odds = spawnOdds(0.3);
    expect(odds['Small Biter']).toBeCloseTo(0.5417, 3);   // 2/3 of the biter nest's, 5/12 of the spitter nest's
    expect(odds['Medium Biter']).toBeCloseTo(0.1667, 3);
    expect(odds['Small Spitter']).toBeCloseTo(0.2917, 3);
    expect(Object.values(spawnOdds(0.95)).reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(Object.keys(spawnOdds(1)).every(type => ENEMY_DEFS[type])).toBe(true);   // every unit exists
  });

  test('one roll per enemy; each enemy costs its own pollution to join', () => {
    const rolls = [0.1, 0.5, 0.6, 0.8];   // odds in order: small biter .54, medium biter .17, small spitter .29
    expect(rollWave(4, 0.3, () => rolls.shift())).toEqual({ 'Small Biter': 2, 'Medium Biter': 1, 'Small Spitter': 1 });
    expect(waveCost({ 'Small Biter': 2, 'Medium Biter': 1, 'Small Spitter': 1 })).toBe(8 + 20 + 4);
    expect(describeEnemies({ 'Small Biter': 2, 'Medium Biter': 1, 'Small Spitter': 1 }))
      .toBe('2 small biters, 1 small spitter and 1 medium biter');   // ENEMY_DEFS order
  });
});

describe('the next wave is rolled ahead', () => {
  test('kept for the Pollution screen, re-rolled when evolution makes it bigger, spent when it sets off', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const store = world({ evolution: 0.02 });                  // a wave of 3
    store.dispatch(checkAttack());
    expect(store.getState().pollution.nextWave).toEqual({ size: 3, enemies: { 'Small Biter': 3 } });
    expect(poolForWave(nextWave(store.getState()))).toBe(312);

    store.dispatch(raiseEvolution({ source: 'time', amount: 0.02 }));   // now a wave of 4 or 5
    expect(nextWave(store.getState())).toBe(null);
    store.dispatch(checkAttack());
    expect(store.getState().pollution.nextWave.size).toBeGreaterThan(3);

    store.dispatch(addPollution(400));
    store.dispatch(checkAttack());
    const swarm = store.getState().swarms.list[0];
    expect(swarm.phase).toBe('approaching');
    expect(store.getState().pollution.nextWave).toBe(null);
    expect(store.getState().pollution.lastAttack.enemies).toEqual({ 'Small Biter': swarm.enemies.length });
  });

  test('a bigger mix costs more: medium biters join for 20 each', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.6);          // at 0.3 this roll is a medium biter
    const store = world({ evolution: 0.3, pool: 300 });
    store.dispatch(checkAttack());
    const { enemies } = store.getState().pollution.nextWave;
    expect(enemies).toEqual({ 'Medium Biter': store.getState().pollution.nextWave.size });
    expect(poolForWave(enemies)).toBe(300 + 20 * store.getState().pollution.nextWave.size);
  });
});

describe('a mixed swarm', () => {
  test('each enemy closes in at its own speed: spitters (40 km/h, range 13) arrive before biters (43.2, 0.5)', () => {
    const store = world();
    expect(closingSeconds(store.getState(), SITE, 'Small Spitter')).toBeCloseTo(5 / (40 / 3.6));
    expect(closingSeconds(store.getState(), SITE, 'Small Biter')).toBeCloseTo(17.5 / 12);
  });

  test('behind one complete layer, biters hit the walls while spitters fire over them', () => {
    const store = world();
    changeInventory(store.dispatch, 'Stone Wall', 100);
    for (let i = 0; i < 100; i++) store.dispatch(addDefence(SITE, 'Stone Wall'));
    store.dispatch(addSwarm({ enemies: { 'Small Biter': 2, 'Small Spitter': 1 }, loc: SITE, where: 'Site #1', approachTicks: 1 }));
    step(store, 1);                                              // the approach ends: all close in
    const swarm = () => store.getState().swarms.list[0];
    expect(swarm().enemies.map(e => e.closeTicks)).toEqual([30, 30, 9]);   // 5 tiles at 11.1 tiles/s
    step(store, 9);                                              // the spitter is in range first
    expect(alerts(store)).toContain('Attack! 2 small biters and 1 small spitter attacked Site #1.');
    expect(swarm().target).toMatchObject({ type: 'Stone Furnace' });
    expect(swarm().wallTarget).toBe(null);
    expect(swarmStatus(store.getState(), swarm())).toBe('Inside');
    step(store, 21);                                             // the biters reach the walls
    expect(swarm().wallTarget).toMatchObject({ type: 'Stone Wall' });
    expect(swarmStatus(store.getState(), swarm())).toBe('At the walls');
  });
});
