// Lab sites (Phase 9 stage 9.2, D32).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeSite1Store, electrify } from '../../../testUtils';
import { changeInventory } from '../../inventory';
import { simulateTicks } from '../../engine/simulateTick';
import { unlockItem } from '../research/researchSlice';
import {
  chooseLab, addMachineToSite, removeMachineFromSite, loadSite, repurposeSite, siteStatus, labSiteNote,
} from './sitesThunks';
import { addInserter } from '../inserters/insertersThunks';
import { consumerDemand } from '../power/consumers';
import { unlock } from '../ingredients/ingredientsSlice';
import Site from '../../../Components/Site';

const site1 = (store) => store.getState().sites.list.find(s => s.id === 1);
const count = (store, name) => store.getState().ingredients[name].count;
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;
// A copy of the state with site `id` mid-cycle (the research engine that starts cycles is stage 9.3).
const changeCycleForTest = (state, id) => ({
  ...state,
  sites: { ...state.sites, list: state.sites.list.map(s => (s.id === id ? { ...s, cycle: { work: 0 } } : s)) },
});

// Site 1 cleared, "Advanced Research" done, a Lab site with `labs` Labs placed.
const labStore = (labs = 1) => {
  const store = makeSite1Store();
  store.dispatch(unlockItem('labs'));
  store.dispatch(chooseLab(1));
  changeInventory(store.dispatch, 'Lab', labs);
  for (let i = 0; i < labs; i++) store.dispatch(addMachineToSite(1));
  return store;
};

test('a Lab site needs the "Advanced Research" (labs) research', () => {
  const store = makeSite1Store();
  store.dispatch(chooseLab(1));
  expect(site1(store).status).toBe('empty');
  store.dispatch(unlockItem('labs'));
  store.dispatch(chooseLab(1));
  expect(site1(store)).toMatchObject({ status: 'active', purpose: 'lab', machineType: 'Lab' });
});

test('Labs come from the idle pool and share the site machine cap', () => {
  const store = labStore(0);
  store.dispatch(addMachineToSite(1));
  expect(lastAlert(store)).toBe('No idle Labs');
  changeInventory(store.dispatch, 'Lab', 11);
  for (let i = 0; i < 11; i++) store.dispatch(addMachineToSite(1));
  expect(site1(store).machines).toBe(10);
  expect(store.getState().ingredients['Lab'].idleCount).toBe(1);
});

test('hand-loading takes science packs only, up to 10 per lab (user\'s choice)', () => {
  const store = labStore(1);
  changeInventory(store.dispatch, 'Red Science', 12);
  changeInventory(store.dispatch, 'Iron Plate', 5);
  for (let i = 0; i < 12; i++) store.dispatch(loadSite(1, 'Red Science'));
  store.dispatch(loadSite(1, 'Iron Plate'));
  expect(site1(store).packs['Red Science']).toBe(10);
  expect(count(store, 'Red Science')).toBe(2);
  expect(count(store, 'Iron Plate')).toBe(5);
  expect(lastAlert(store)).toBe('Cannot add more Red Science, limit reached.');
});

test('removing a Lab refunds the packs above the new limit; then the site can be repurposed', () => {
  const store = labStore(2);
  changeInventory(store.dispatch, 'Red Science', 15);
  for (let i = 0; i < 15; i++) store.dispatch(loadSite(1, 'Red Science'));
  store.dispatch(removeMachineFromSite(1));
  expect(site1(store).packs['Red Science']).toBe(10);
  expect(count(store, 'Red Science')).toBe(5);
  store.dispatch(removeMachineFromSite(1));
  expect(site1(store).packs['Red Science']).toBe(0);
  expect(count(store, 'Red Science')).toBe(15);
  store.dispatch(repurposeSite(1));
  expect(site1(store).status).toBe('empty');
});

test('inserters feed packs to 20% of the limit (D21): 2 per lab', () => {
  const store = labStore(1);
  changeInventory(store.dispatch, 'Red Science', 10);
  changeInventory(store.dispatch, 'Wood', 5);
  changeInventory(store.dispatch, 'Burner Inserter', 1);
  store.dispatch(addInserter('site:1', 'Burner Inserter'));
  store.dispatch(simulateTicks(400));
  expect(site1(store).packs['Red Science']).toBe(2);
});

test('glow and note: no power, then no packs, then ready (amber)', () => {
  const store = labStore(1);
  expect(siteStatus(store.getState(), site1(store))).toBe('fuelReq');
  expect(labSiteNote(store.getState(), site1(store))).toMatch(/No power/);
  electrify(store, 'site:1');
  expect(siteStatus(store.getState(), site1(store))).toBe('inputReq');
  changeInventory(store.dispatch, 'Red Science', 1);
  store.dispatch(loadSite(1, 'Red Science'));
  expect(siteStatus(store.getState(), site1(store))).toBe('outputFull');
  expect(labSiteNote(store.getState(), site1(store))).toBe('Ready: choose a research on the Research screen.');
});

test('a connected Lab draws 60 kW only while working (0 idle, from the data)', () => {
  const store = labStore(2);
  electrify(store, 'site:1');
  expect(consumerDemand(store.getState())).toBe(0);
  const state = changeCycleForTest(store.getState(), 1);
  expect(consumerDemand(state)).toBe(120);
});

test('the site menu offers Lab once researched, and the Lab site shows its pack slot', () => {
  const store = makeSite1Store();
  store.dispatch(unlockItem('labs'));
  store.dispatch(unlock({ itemName: 'Red Science' }));
  render(<Provider store={store}><Site siteId={1} /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Select function' }));
  fireEvent.click(screen.getByText('Lab'));
  expect(screen.getByText('Site #1: Lab')).toBeInTheDocument();
  expect(screen.getByText('Science packs')).toBeInTheDocument();
});
