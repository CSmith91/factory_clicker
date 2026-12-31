// Defences (D53 step 2): Stone Walls and Gun Turrets placed in a site's or patch's Defences
// section. No fighting yet: that comes with the approach phases (step 4).
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { makeSite1Store } from '../../../testUtils';
import { serialize, mergeSaved } from '../../persistence';
import { changeInventory } from '../../inventory';
import { repeatAction } from '../../repeatAction';
import { getStorageLimit } from '../../selectors';
import { unlockItem } from '../research/researchSlice';
import { setPurpose } from '../sites/sitesSlice';
import { RESEARCH_DEFS } from '../../../data/research';
import { recordLoss } from '../ghosts/ghostsSlice';
import { placedUnits } from '../health/health';
import { pickUnit, destroyUnit, nextLocation } from '../swarms/swarms';
import { repurposeSite } from '../sites/sitesThunks';
import { addDefence, removeDefence } from './defencesThunks';
import { placedDefence } from './defencesSlice';
import { layerSize, wallLayers, partialDelaySeconds, rangeNeeded, wallSummary } from './walls';
import { INGREDIENT_DEFS } from '../../../data/items';
import Defences from '../../../Components/Defences';

const WALL = 'Stone Wall';
const TURRET = 'Gun Turret';
const LOC = 'patch:Stone';
const owned = (store, type) => store.getState().ingredients[type];
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);
const withDefences = (walls = 0, turrets = 0) => {
  const store = makeStore();
  changeInventory(store.dispatch, WALL, walls);
  changeInventory(store.dispatch, TURRET, turrets);
  return store;
};

describe('wall layers (user\'s design)', () => {
  test('layer n holds 100 + 10 x (n - 1), filled from the inside out', () => {
    expect([1, 2, 3, 4].map(layerSize)).toEqual([100, 110, 120, 130]);
    expect(wallLayers(99)).toEqual({ complete: 0, partial: 99, partialSize: 100 });
    expect(wallLayers(100)).toEqual({ complete: 1, partial: 0, partialSize: 110 });
    expect(wallLayers(210)).toEqual({ complete: 2, partial: 0, partialSize: 120 });
    expect(wallLayers(250)).toEqual({ complete: 2, partial: 40, partialSize: 120 });
  });

  test('a partial outer layer delays by its share of 0.5 s: 80 of 100 -> 0.4 s', () => {
    expect(partialDelaySeconds(80)).toBeCloseTo(0.4);
    expect(partialDelaySeconds(99)).toBeCloseTo(0.495);
    expect(partialDelaySeconds(100)).toBe(0);
    expect(partialDelaySeconds(155)).toBeCloseTo(0.25);   // 55 of 110
  });

  test('complete layers need range over 12, plus 1 per further layer', () => {
    expect([0, 1, 2, 3].map(rangeNeeded)).toEqual([0, 12, 13, 14]);
  });

  test('the line under the walls says what they do', () => {
    expect(wallSummary(0)).toBe('0 / 100 towards the first layer');
    expect(wallSummary(80)).toBe('80 / 100 towards the first layer (+0.40 s delay)');
    expect(wallSummary(140)).toBe('1 complete layer · 40 / 110 towards layer 2 (+0.18 s delay) · enemies need range over 12');
    expect(wallSummary(210)).toBe('2 complete layers · 0 / 120 towards layer 3 · enemies need range over 13');
  });
});

describe('the items (accepted D25 proposals)', () => {
  test('Gun Turret and Stone Wall: Factorio recipes and stats, the user\'s groups', () => {
    expect(INGREDIENT_DEFS[TURRET]).toMatchObject({ group: 'm9', cost: { Gear: 10, 'Copper Plate': 10, 'Iron Plate': 20 }, craftTime: 8, isDefence: true, maxHealth: 400, range: 18, fireRate: 10 });
    expect(INGREDIENT_DEFS[WALL]).toMatchObject({ group: 'm8', cost: { Brick: 5 }, craftTime: 0.5, isDefence: true, maxHealth: 350 });
    expect(INGREDIENT_DEFS[WALL].resistances.acid).toEqual({ flat: 0, percent: 80 });
  });

  test('turrets are capped like machines, walls like intermediate products', () => {
    const { storage } = makeStore().getState();
    expect(getStorageLimit(storage, TURRET)).toBe(storage.Machines);
    expect(getStorageLimit(storage, WALL)).toBe(storage.Ingredients);
  });

  test('the Turrets and Stone Walls researches unlock them', () => {
    expect(RESEARCH_DEFS.turrets.effects).toEqual([{ unlock: TURRET }]);
    expect(RESEARCH_DEFS.walls.effects).toEqual([{ unlock: WALL }]);
  });
});

describe('placing them', () => {
  test('from the idle pool, like machines; taking one off puts it back', () => {
    const store = withDefences(3, 1);
    store.dispatch(addDefence(LOC, WALL));
    store.dispatch(addDefence(LOC, TURRET));
    expect(placedDefence(store.getState(), LOC, WALL)).toBe(1);
    expect(placedDefence(store.getState(), LOC, TURRET)).toBe(1);
    expect(owned(store, WALL)).toMatchObject({ count: 3, idleCount: 2 });
    expect(owned(store, TURRET)).toMatchObject({ count: 1, idleCount: 0 });
    store.dispatch(addDefence(LOC, TURRET));
    expect(alerts(store)).toContain('No idle Gun Turrets');
    store.dispatch(removeDefence(LOC, WALL));
    expect(owned(store, WALL)).toMatchObject({ count: 3, idleCount: 3 });
  });

  test('bulk works: +10 places what it can', () => {
    const store = withDefences(7);
    expect(store.dispatch(repeatAction(() => addDefence(LOC, WALL), 10))).toBe(7);
    expect(placedDefence(store.getState(), LOC, WALL)).toBe(7);
  });

  test('only on active sites and on patches', () => {
    const store = makeSite1Store();
    changeInventory(store.dispatch, WALL, 1);
    store.dispatch(addDefence('site:1', WALL));          // cleared but empty: no
    expect(placedDefence(store.getState(), 'site:1', WALL)).toBe(0);
    store.dispatch(setPurpose({ siteId: 1, purpose: 'furnace', machineType: 'Stone Furnace' }));
    store.dispatch(addDefence('site:1', WALL));
    expect(placedDefence(store.getState(), 'site:1', WALL)).toBe(1);
    store.dispatch(repurposeSite(1));
    expect(alerts(store)).toContain('Take the walls and turrets off this site first.');
  });

  test('placing one back counts down its ghost badge', () => {
    const store = withDefences(1);
    store.dispatch(recordLoss({ loc: LOC, type: WALL, expiresAt: 999 }));
    store.dispatch(addDefence(LOC, WALL));
    expect(store.getState().ghosts.byLoc[LOC]).toBeUndefined();
  });

  test('saved; older saves start with none', () => {
    const store = withDefences(2, 1);
    store.dispatch(addDefence(LOC, WALL));
    store.dispatch(addDefence(LOC, TURRET));
    const saved = serialize(store.getState());
    expect(saved.defences.byLoc[LOC]).toMatchObject({ walls: 1, turrets: 1 });
    const initial = rootReducer(undefined, { type: '@@test/init' });
    const { defences, ...old } = saved;
    expect(mergeSaved(initial, old).defences).toEqual({ byLoc: {} });
  });
});

describe('health and swarms', () => {
  test('turrets and walls have health; swarms inside pick turrets but never walls (they stand outside)', () => {
    const store = withDefences(5, 1);
    for (let i = 0; i < 5; i++) store.dispatch(addDefence(LOC, WALL));
    store.dispatch(addDefence(LOC, TURRET));
    const placed = placedUnits(store.getState());
    expect(placed).toMatchObject({ [`${LOC}|${WALL}`]: 5, [`${LOC}|${TURRET}`]: 1 });
    for (const roll of [0, 0.5, 0.99]) expect(pickUnit(store.getState(), LOC, placed, roll).type).toBe(TURRET);
  });

  test('a place with only walls is not somewhere a swarm moves to', () => {
    const store = withDefences(1);
    store.dispatch(addDefence(LOC, WALL));
    expect(nextLocation(store.getState(), 0, 0)).toBeNull();
  });

  test('destroyed: you own one fewer, nothing comes back', () => {
    const store = withDefences(0, 1);
    store.dispatch(addDefence(LOC, TURRET));
    store.dispatch(destroyUnit(LOC, TURRET));
    expect(placedDefence(store.getState(), LOC, TURRET)).toBe(0);
    expect(owned(store, TURRET)).toMatchObject({ count: 0, idleCount: 0 });
  });
});

describe('the Defences section', () => {
  test('hidden until Stone Walls or Turrets is researched; each row comes with its own research', () => {
    const store = withDefences(150, 2);
    const { rerender } = render(<Provider store={store}><Defences loc={LOC} /></Provider>);
    expect(screen.queryByText('Defences')).not.toBeInTheDocument();

    store.dispatch(unlockItem('walls'));
    rerender(<Provider store={store}><Defences loc={LOC} /></Provider>);
    const section = screen.getByLabelText(`Defences at ${LOC}`);
    expect(within(section).getByRole('button', { name: `Add ${WALL} to ${LOC}` })).toBeInTheDocument();
    expect(within(section).queryByRole('button', { name: `Add ${TURRET} to ${LOC}` })).not.toBeInTheDocument();

    for (let i = 0; i < 140; i++) fireEvent.click(within(section).getByRole('button', { name: `Add ${WALL} to ${LOC}` }));
    expect(section).toHaveTextContent('1 complete layer · 40 / 110 towards layer 2 (+0.18 s delay) · enemies need range over 12');
    expect(section).toHaveTextContent('140 (10 idle)');

    store.dispatch(unlockItem('turrets'));
    rerender(<Provider store={store}><Defences loc={LOC} /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: `Add ${TURRET} to ${LOC}` }));
    expect(placedDefence(store.getState(), LOC, TURRET)).toBe(1);
  });
});
