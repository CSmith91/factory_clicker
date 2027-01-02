// A site's guard (D57 step 3): rolled once when its row is found, saved on the site.
import { makeStore } from '../../store';
import { changeInventory } from '../../inventory';
import { unlockItem } from '../research/researchSlice';
import { findRow } from '../expansion/expansionThunks';
import { migrations, SAVE_VERSION } from '../../persistence';
import { nestAt } from './nests';
import { rollGuard, wormSize, spittersAppear, withGuards, describeNests, describeWorms } from './guard';
import { WORM_DEFS, WORMS_PER_NEST, SPITTER_NEST_CHANCE, WORM_FIRST_SITE, wormChance } from '../../../data/enemies';

// A `random` that hands out these rolls in turn
const rolls = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

test('the data, as accepted (D25)', () => {
  expect(Object.fromEntries(Object.entries(WORM_DEFS).map(([k, d]) => [k, [d.health, d.damage, d.attacksPerSecond, d.range, d.firstRow, d.evolution]]))).toEqual({
    'Small Worm':    [200, 36, 0.65, 25, 3, 0],
    'Medium Worm':   [400, 48, 0.65, 30, 5, 0.3],
    'Big Worm':      [750, 72, 0.65, 38, 8, 0.5],
    'Behemoth Worm': [750, 96, 0.65, 48, 11, 0.9],
  });
  expect([WORMS_PER_NEST, SPITTER_NEST_CHANCE, WORM_FIRST_SITE]).toEqual([1, 0.5, 9]);
  expect([0, 0.3, 0.5, 0.75, 1].map(wormChance)).toEqual([0.25, 0.55, 0.75, 1, 1]);
});

test('spitters appear in the spawn table past evolution 0.25', () => {
  expect(spittersAppear(0)).toBe(false);
  expect(spittersAppear(0.25)).toBe(false);
  expect(spittersAppear(0.26)).toBe(true);
  expect(spittersAppear(1)).toBe(true);
});

test('the biggest worm the row and the evolution allow', () => {
  expect(wormSize(2, 1)).toBe(null);
  expect(wormSize(3, 0)).toBe('Small Worm');
  expect(wormSize(5, 0.29)).toBe('Small Worm');     // row 5, but not evolved enough
  expect(wormSize(5, 0.3)).toBe('Medium Worm');
  expect(wormSize(7, 0.9)).toBe('Medium Worm');     // evolved, but not far enough out
  expect(wormSize(11, 0.6)).toBe('Big Worm');
  expect(wormSize(11, 0.95)).toBe('Behemoth Worm');
});

describe('rolling a site', () => {
  test('rows 1 and 2 have no guard', () => {
    expect(rollGuard(6, 0.5)).toBe(null);
  });

  test('sites 7 and 8 have nests only, whatever the rolls', () => {
    expect(rollGuard(7, 0.9, () => 0)).toEqual({ nests: ['Spitter Nest'], worms: [] });
    expect(rollGuard(8, 0, () => 0)).toEqual({ nests: ['Biter Nest'], worms: [] });
  });

  test('all Biter Nests until spitters appear, then 50/50', () => {
    expect(rollGuard(10, 0.2, () => 0).nests).toEqual(['Biter Nest', 'Biter Nest']);
    // site 10 (row 4): 2 nests at 0.5; a roll under 0.5 is a Spitter Nest
    expect(rollGuard(10, 0.5, rolls(0.4, 0.6, 0.9, 0.9)).nests).toEqual(['Spitter Nest', 'Biter Nest']);
  });

  test('from site 9, each nest has a worm wormChance of the time, at most one', () => {
    expect(rollGuard(9, 0, () => 0.2).worms).toEqual(['Small Worm']);   // 0.2 < 0.25
    expect(rollGuard(9, 0, () => 0.3).worms).toEqual([]);               // 0.3 ≥ 0.25
    // site 13 (row 5) at 0.3: 3 nests, every roll a hit: 3 medium worms, no more
    expect(rollGuard(13, 0.3, () => 0)).toEqual({ nests: ['Spitter Nest', 'Spitter Nest', 'Spitter Nest'], worms: ['Medium Worm', 'Medium Worm', 'Medium Worm'] });
  });

  test('the tile wording', () => {
    expect(describeNests(['Biter Nest', 'Spitter Nest', 'Biter Nest'])).toBe('2 Biter Nests and 1 Spitter Nest');
    expect(describeWorms(['Small Worm', 'Small Worm'])).toBe('2 small worms');
    expect(describeWorms([])).toBe('no worms');
  });
});

describe('when and how often the roll happens', () => {
  afterEach(() => jest.restoreAllMocks());

  test('finding a row rolls its guarded sites once; the roll is kept', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    const store = makeStore();
    store.dispatch(unlockItem('radar'));
    changeInventory(store.dispatch, 'Radar', 100);
    store.dispatch(findRow());                                   // row 2: no nests
    expect(store.getState().sites.list.slice(3).every(s => !s.guard)).toBe(true);
    store.dispatch(findRow());                                   // row 3: sites 7, 8, 9
    const guards = store.getState().sites.list.slice(6).map(s => s.guard);
    expect(guards).toEqual([
      { nests: ['Biter Nest'], worms: [] },
      { nests: ['Biter Nest'], worms: [] },
      { nests: ['Biter Nest'], worms: ['Small Worm'] },
    ]);
    Math.random.mockReturnValue(0.99);                           // a fresh roll would differ...
    store.dispatch(findRow());                                   // ...but row 3 keeps its own
    expect(store.getState().sites.list.slice(6, 9).map(s => s.guard)).toEqual(guards);
    expect(nestAt(store.getState(), 9)).toMatchObject({ nests: 1, types: ['Biter Nest'], worms: ['Small Worm'] });
  });

  test('save v7 rolls the guarded sites of older saves, once, with the saved evolution', () => {
    expect(SAVE_VERSION).toBe(7);
    const site = (id, extra = {}) => ({ id, status: 'blocked', clearProgress: 0, ...extra });
    const v6 = {
      pollution: { evolution: 0.5 },
      sites: { list: [site(3, { status: 'active' }), site(7), site(8, { nestCleared: true }), site(13)] },
    };
    const v7 = migrations[7](v6);
    const [s3, s7, s8, s13] = v7.sites.list;
    expect(s3.guard).toBeUndefined();                           // row 1
    expect(s8.guard).toBeUndefined();                           // its nests are already gone
    expect(s7.guard.nests).toHaveLength(1);
    expect(s13.guard.nests).toHaveLength(3);
    expect(s13.guard.worms.every(w => w === 'Medium Worm')).toBe(true);   // row 5 at 0.5
    expect(migrations[7](v7)).toEqual(v7);                      // already rolled: kept
    expect(migrations[7]({ game: {} })).toEqual({ game: {} });
  });

  test('withGuards leaves rolled sites alone', () => {
    const rolled = { id: 7, status: 'blocked', guard: { nests: ['Spitter Nest'], worms: [] } };
    expect(withGuards([rolled], 0)[0]).toBe(rolled);
  });
});
