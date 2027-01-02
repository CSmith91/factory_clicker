// Nest sites (stage 11.9a, D51): rows 3+ are guarded by Biter Nests (row 3: 1 per site,
// row 4: 2...), whose health and spawn time follow evolution in proportion.
import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../../store';
import { addSiteRow } from '../sites/sitesSlice';
import { raiseEvolution } from '../pollution/pollutionSlice';
import { clearTrees, shootTrees } from '../sites/sitesThunks';
import { nestAt, nestHealth, spawnSeconds, NEST_BLOCKS } from './nests';
import { nestsForRow } from '../../../data/enemies';
import Site from '../../../Components/Site';

const world = (rows = 4) => {
  const store = makeStore();
  while (store.getState().sites.list.length < rows * 3) store.dispatch(addSiteRow(3));
  return store;
};
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);

test('one more nest per site each row, from row 3', () => {
  expect([1, 2, 3, 4, 5].map(nestsForRow)).toEqual([0, 0, 1, 2, 3]);
});

test('nest health and spawn time follow evolution in proportion', () => {
  expect([0, 0.5, 1].map(e => nestHealth(e))).toEqual([350, 1925, 3500]);
  expect([0, 0.5, 1].map(e => spawnSeconds(e))).toEqual([6, 4.25, 2.5]);
  expect(nestHealth(0.5, 'Spitter Nest')).toBe(1925);          // the same stats (Factorio 1.1)
});

test('row-3+ blocked sites are guarded; rows 1-2 and won sites are not', () => {
  const store = world(4);
  const s = store.getState();
  expect(nestAt(s, 7)).toMatchObject({ nests: 1, health: 350 });
  expect(nestAt(s, 12)).toMatchObject({ nests: 2, health: 350 });
  expect(nestAt(s, 4)).toBeNull();
  const won = { ...s, sites: { ...s.sites, list: s.sites.list.map(x => (x.id === 7 ? { ...x, nestCleared: true } : x)) } };
  expect(nestAt(won, 7)).toBeNull();
});

test('nest health is shown at the current evolution', () => {
  const store = world(3);
  store.dispatch(raiseEvolution({ source: 'time', amount: 0.5 }));
  expect(nestAt(store.getState(), 7).health).toBeCloseTo(1925);
});

test('a guarded site cannot be cleared or shot until its nest is raided', () => {
  const store = world(3);
  store.dispatch(clearTrees(7));
  expect(store.getState().sites.clearing).toBeNull();
  store.dispatch(shootTrees(7));
  expect(store.getState().sites.list.find(x => x.id === 7).clearProgress).toBe(0);
  expect(alerts(store).filter(t => t === NEST_BLOCKS)).toHaveLength(2);
  store.dispatch(clearTrees(4));
  expect(store.getState().sites.clearing).toMatchObject({ siteId: 4 });
});

test('the tile shows the nest instead of the clearing buttons', () => {
  const store = world(4);
  render(<Provider store={store}><Site siteId={10} /></Provider>);
  expect(screen.getByText('2 Biter Nests')).toBeInTheDocument();
  expect(screen.getByText('350 health each')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Clear trees/ })).not.toBeInTheDocument();
});
