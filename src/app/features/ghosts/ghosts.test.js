// Ghost badges (stage 11.6c, D48): what swarms destroyed, counted down as it is placed back,
// gone when all are back or GHOST_BADGE_SECONDS of game time after the latest loss.
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { serialize } from '../../persistence';
import { setDamaged } from '../health/healthSlice';
import { addSwarm } from '../swarms/swarmsSlice';
import { advanceSwarms } from '../swarms/swarms';
import { addMachineToSite } from '../sites/sitesThunks';
import { addDrill } from '../drills/drillsThunks';
import { recordLoss, placeBack } from './ghostsSlice';
import { GHOST_BADGE_SECONDS } from '../../../data/enemies';
import GhostBadge from '../../../Components/GhostBadge';

const LIFE = GHOST_BADGE_SECONDS * 20;
const world = ({ furnaces = 1, idle = 0, tick = 0 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => {
    if (s.id === 1 || s.id === 2) return { ...s, status: 'active', purpose: 'furnace', machineType: 'Stone Furnace', machines: s.id === 1 ? furnaces : 0, fuel: {}, cycle: null };
    return { ...s, status: s.id <= 3 ? 'empty' : 'blocked' };
  });
  return makeStore({
    ...initial,
    game: { ...initial.game, tickCount: tick },
    sites: { ...initial.sites, list },
    ingredients: {
      ...initial.ingredients,
      'Stone Furnace': { ...initial.ingredients['Stone Furnace'], count: furnaces + idle, idleCount: idle },
      'Burner Drill': { ...initial.ingredients['Burner Drill'], count: idle, idleCount: idle },
    },
  });
};
const ghosts = (store) => store.getState().ghosts.byLoc;

beforeEach(() => jest.spyOn(Math, 'random').mockReturnValue(0));
afterEach(() => jest.restoreAllMocks());

test('a destroyed machine leaves a ghost on its site for GHOST_BADGE_SECONDS of game time', () => {
  const store = world({ tick: 100 });
  store.dispatch(setDamaged({ key: 'site:1|Stone Furnace', hps: [0.5] }));
  store.dispatch(addSwarm({ enemy: 'Small Biter', biters: [15], loc: 'site:1', where: 'Site #1' }));
  store.dispatch(advanceSwarms());
  expect(ghosts(store)).toEqual({ 'site:1': { lost: { 'Stone Furnace': 1 }, expiresAt: 100 + LIFE } });
});

test('each new loss at a location restarts its badge time', () => {
  const store = world();
  store.dispatch(recordLoss({ loc: 'site:1', type: 'Stone Furnace', expiresAt: 500 }));
  store.dispatch(recordLoss({ loc: 'site:1', type: 'Inserter', expiresAt: 900 }));
  expect(ghosts(store)['site:1']).toEqual({ lost: { 'Stone Furnace': 1, Inserter: 1 }, expiresAt: 900 });
});

test('placing the same type at the same place counts it down; the badge goes when all are back', () => {
  const store = world({ furnaces: 0, idle: 3 });
  store.dispatch(recordLoss({ loc: 'site:1', type: 'Stone Furnace', expiresAt: LIFE }));
  store.dispatch(recordLoss({ loc: 'site:1', type: 'Stone Furnace', expiresAt: LIFE }));
  store.dispatch(addMachineToSite(2));                       // another site: no change
  expect(ghosts(store)['site:1'].lost).toEqual({ 'Stone Furnace': 2 });
  store.dispatch(addMachineToSite(1));
  expect(ghosts(store)['site:1'].lost).toEqual({ 'Stone Furnace': 1 });
  store.dispatch(addMachineToSite(1));
  expect(ghosts(store)).toEqual({});
});

test('patches have ghosts too: a drill placed back counts down', () => {
  const store = world({ idle: 1 });
  store.dispatch(recordLoss({ loc: 'patch:Stone', type: 'Burner Drill', expiresAt: LIFE }));
  store.dispatch(placeBack({ loc: 'patch:Stone', type: 'Stone Furnace' }));   // wrong type: no change
  expect(ghosts(store)['patch:Stone'].lost).toEqual({ 'Burner Drill': 1 });
  store.dispatch(addDrill('Stone', 'Burner Drill'));
  expect(ghosts(store)).toEqual({});
});

test('the badge expires once its time is up', () => {
  const store = world({ tick: LIFE });
  store.dispatch(recordLoss({ loc: 'site:1', type: 'Stone Furnace', expiresAt: LIFE + 1 }));
  store.dispatch(recordLoss({ loc: 'site:2', type: 'Stone Furnace', expiresAt: LIFE }));
  store.dispatch(advanceSwarms());
  expect(Object.keys(ghosts(store))).toEqual(['site:1']);
});

test('ghosts are saved', () => {
  const store = world();
  store.dispatch(recordLoss({ loc: 'site:1', type: 'Stone Furnace', expiresAt: 9 }));
  expect(serialize(store.getState()).ghosts.byLoc['site:1'].lost).toEqual({ 'Stone Furnace': 1 });
});

test('one badge per type lost, each with its own number; its hover box names it and says when the memory fades', () => {
  const store = world();
  store.dispatch(recordLoss({ loc: 'site:1', type: 'Stone Furnace', expiresAt: LIFE }));
  store.dispatch(recordLoss({ loc: 'site:1', type: 'Stone Furnace', expiresAt: LIFE }));
  store.dispatch(recordLoss({ loc: 'site:1', type: 'Inserter', expiresAt: LIFE }));
  render(<Provider store={store}><GhostBadge loc="site:1" /><GhostBadge loc="site:2" /></Provider>);
  const furnaces = screen.getByLabelText('2 Stone Furnace destroyed, not yet replaced');
  const inserter = screen.getByLabelText('1 Inserter destroyed, not yet replaced');
  expect(furnaces).not.toHaveAttribute('title');                   // no browser tooltip
  expect(screen.getAllByRole('tooltip')).toHaveLength(2);         // a box per badge
  const tip = within(furnaces).getByRole('tooltip');
  expect(furnaces).toHaveAttribute('aria-describedby', tip.id);
  expect(within(tip).getByText('Stone Furnace')).toBeInTheDocument();   // the name beside the icon...
  expect(within(tip).getByText('2')).toBeInTheDocument();               // ...and the count in its corner
  expect(within(tip).queryByText('Inserter')).not.toBeInTheDocument(); // only its own type
  expect(tip).toHaveTextContent('This memory will disappear in about 10 minutes.');
  const inserterTip = within(inserter).getByRole('tooltip');
  expect(within(inserterTip).getByText('Inserter')).toBeInTheDocument();
  expect(within(inserterTip).getByText('1')).toBeInTheDocument();
  expect(screen.getAllByRole('status')).toHaveLength(1);           // one group per place; site 2 has none
});
