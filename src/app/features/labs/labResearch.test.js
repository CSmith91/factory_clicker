// The lab research engine (Phase 9 stage 9.3, D32/D33).
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeSite1Store, electrify } from '../../../testUtils';
import { changeInventory } from '../../inventory';
import { simulateTicks } from '../../engine/simulateTick';
import { serialize } from '../../persistence';
import { unlockItem } from '../research/researchSlice';
import { applyResearch, checkResearchVisibility } from '../research/researchThunks';
import { chooseLab, addMachineToSite, removeMachineFromSite, loadSite, siteStatus } from '../sites/sitesThunks';
import { consumerDemand } from '../power/consumers';
import { changeTestLoad } from '../power/powerSlice';
import { RESEARCH_DEFS } from '../../../data/research';
import { startResearch, unitWork, unitsDone } from './labsThunks';
import Research from '../../../Components/Research';
import { incrementOreCount } from '../ores/oresSlice';

const site1 = (store) => store.getState().sites.list.find(s => s.id === 1);
const research = (store, key) => store.getState().unlockables[key];
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;
const UNIT = unitWork('automation1');   // 10 s = 200 ticks at speed 1

// A powered Lab site on site 1 with `labs` Labs and `packs` Red Science loaded.
const labStore = ({ labs = 1, packs = 10 } = {}) => {
  const store = makeSite1Store();
  store.dispatch(unlockItem('labs'));
  store.dispatch(chooseLab(1));
  changeInventory(store.dispatch, 'Lab', labs);
  for (let i = 0; i < labs; i++) store.dispatch(addMachineToSite(1));
  changeInventory(store.dispatch, 'Red Science', packs);
  for (let i = 0; i < packs; i++) store.dispatch(loadSite(1, 'Red Science'));
  electrify(store, 'site:1');
  store.dispatch(checkResearchVisibility());
  return store;
};

test('Automation data: 10 units of 1 Red Science and 10 s each (D25)', () => {
  expect(RESEARCH_DEFS.automation1).toMatchObject({ units: 10, unitCost: { 'Red Science': 1 }, unitTime: 10, requires: [] });
  expect(UNIT).toBe(200);
});

test('root pack researches appear once a Lab site is placed (D33), not before', () => {
  const store = makeSite1Store();
  store.dispatch(unlockItem('labs'));
  store.dispatch(checkResearchVisibility());
  expect(research(store, 'automation1').isVisible).toBe(false);
  store.dispatch(chooseLab(1));
  store.dispatch(checkResearchVisibility());
  expect(research(store, 'automation1').isVisible).toBe(true);
});

test('a pack research cannot be bought instantly, and cannot start before it is visible', () => {
  const store = makeSite1Store();
  expect(store.dispatch(startResearch('automation1'))).toBe(false);
  const lab = labStore();
  expect(lab.dispatch(applyResearch('automation1'))).toBe(false);
  expect(lab.dispatch(startResearch('automation1'))).toBe(true);
  expect(lab.getState().labResearch.active).toBe('automation1');
});

test('with no active research the labs idle (amber) and spend nothing', () => {
  const store = labStore();
  store.dispatch(simulateTicks(300));
  expect(site1(store).packs['Red Science']).toBe(10);
  expect(siteStatus(store.getState(), site1(store))).toBe('outputFull');
});

test('one lab: a unit takes 1 pack and 10 s, and draws 60 kW while it runs', () => {
  const store = labStore();
  store.dispatch(startResearch('automation1'));
  store.dispatch(simulateTicks(1));
  expect(site1(store).packs['Red Science']).toBe(9);
  expect(site1(store).cycle.research).toBe('automation1');
  expect(consumerDemand(store.getState())).toBe(60);
  expect(siteStatus(store.getState(), site1(store))).toBe('active');
  store.dispatch(simulateTicks(UNIT - 1));
  expect(unitsDone(store.getState(), 'automation1')).toBe(0);
  store.dispatch(simulateTicks(1));
  expect(unitsDone(store.getState(), 'automation1')).toBe(1);
});

test('two labs share one cycle and finish a unit twice as fast (D33)', () => {
  const store = labStore({ labs: 2 });
  store.dispatch(startResearch('automation1'));
  store.dispatch(simulateTicks(UNIT / 2 + 1));
  expect(unitsDone(store.getState(), 'automation1')).toBe(1);
});

test('completing all units unlocks the research, applies it, idles the labs and says so', () => {
  const store = labStore({ labs: 10 });
  changeInventory(store.dispatch, 'Red Science', 5);   // in the inventory, not loaded
  store.dispatch(startResearch('automation1'));
  store.dispatch(simulateTicks(10 * (UNIT / 10 + 1) + 5));
  expect(research(store, 'automation1').unlocked).toBe(true);
  expect(store.getState().labResearch.active).toBe(null);
  expect(lastAlert(store)).toBe('Research complete: Automation');
  expect(site1(store).packs['Red Science']).toBe(0);   // exactly 10 used
  expect(store.getState().ingredients['Long Inserter'].unlocked).toBe(true);   // its effect (D25, 9.4)
  expect(store.getState().ingredients['Red Science'].count).toBe(5);   // the spare 5 never taken
  expect(siteStatus(store.getState(), site1(store))).toBe('inputReq');   // empty: red, as the 9.2 layout
});

test('without power nothing starts; at half power a unit takes twice as long (Q8.2)', () => {
  const unpowered = makeSite1Store();
  unpowered.dispatch(unlockItem('labs'));
  unpowered.dispatch(chooseLab(1));
  changeInventory(unpowered.dispatch, 'Lab', 1);
  unpowered.dispatch(addMachineToSite(1));
  changeInventory(unpowered.dispatch, 'Red Science', 1);
  unpowered.dispatch(loadSite(1, 'Red Science'));
  unpowered.dispatch(checkResearchVisibility());
  unpowered.dispatch(startResearch('automation1'));
  unpowered.dispatch(simulateTicks(50));
  expect(site1(unpowered).cycle).toBe(null);

  const store = labStore();
  store.dispatch(changeTestLoad(1740));   // 1800 kW wanted of 900: satisfaction 0.5
  store.dispatch(startResearch('automation1'));
  store.dispatch(simulateTicks(UNIT + 20));
  expect(unitsDone(store.getState(), 'automation1')).toBe(0);
  expect(site1(store).cycle.work).toBeGreaterThan(UNIT / 2 - 10);
  expect(site1(store).cycle.work).toBeLessThan(UNIT / 2 + 20);
});

test('removing a lab mid-unit loses that unit (D18 Q6.3)', () => {
  const store = labStore({ labs: 2 });
  store.dispatch(startResearch('automation1'));
  store.dispatch(simulateTicks(20));
  store.dispatch(removeMachineFromSite(1));
  expect(site1(store).cycle).toBe(null);
  expect(unitsDone(store.getState(), 'automation1')).toBe(0);
  expect(site1(store).packs['Red Science']).toBe(9);
});

test('switching mid-unit: the started unit finishes for the research it started (D33)', () => {
  RESEARCH_DEFS.zzTest = { title: 'Test', desc: '', units: 5, unitCost: { 'Red Science': 1 }, unitTime: 10, requires: [], effects: [] };
  try {
    const store = labStore();
    store.dispatch({ type: 'unlockables/setVisibility', payload: { key: 'automation1', isVisible: true } });
    store.dispatch(startResearch('automation1'));
    store.dispatch(simulateTicks(UNIT / 2));
    // Switch to another pack research (test-only entry, set active directly)
    store.dispatch({ type: 'labResearch/setActiveResearch', payload: 'zzTest' });
    store.dispatch(simulateTicks(UNIT / 2 + 1));
    expect(unitsDone(store.getState(), 'automation1')).toBe(1);
    expect(site1(store).cycle.research).toBe('zzTest');
  } finally {
    delete RESEARCH_DEFS.zzTest;
  }
});

test('progress and the active research are saved', () => {
  const store = labStore();
  store.dispatch(startResearch('automation1'));
  store.dispatch(simulateTicks(UNIT + 1));
  expect(serialize(store.getState()).labResearch).toEqual({ active: 'automation1', unitsDone: { automation1: 1 } });
});

test('the Research screen lists Automation with its unit cost and a Start button', () => {
  const store = labStore();
  render(<Provider store={store}><Research /></Provider>);
  expect(screen.getAllByText(/10 units, each 1 Red Science and 10 s in a lab/).length).toBeGreaterThan(0);
  expect(screen.getByRole('progressbar', { name: 'Automation progress' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Start Automation' }));
  expect(store.getState().labResearch.active).toBe('automation1');
  expect(screen.getByRole('button', { name: 'Researching Automation' })).toBeDisabled();
});

test('alerts play cannot.wav, but a finished research plays unlock.wav (user\'s choice)', () => {
  const store = labStore({ labs: 10 });
  store.dispatch(startResearch('automation1'));
  store.dispatch({ type: 'notifications/addAlert', payload: { text: 'x', sound: 'cannot', createdAt: 0 } });
  expect(store.getState().notifications.playAudio).toBe('cannot');
  store.dispatch(simulateTicks(10 * (UNIT / 10 + 1) + 5));
  expect(lastAlert(store)).toBe('Research complete: Automation');
  expect(store.getState().notifications.playAudio).toBe('unlock');
});

describe('the Research button flashes amber when it needs the player (2026-12-18)', () => {
  const ring = () => screen.queryByTestId('research-attention');
  const ResearchScreen = require('../../../Components/ResearchScreen').default;

  test('pre-lab: only while something is affordable', () => {
    const store = makeSite1Store();
    render(<Provider store={store}><ResearchScreen /></Provider>);
    expect(ring()).toBeNull();
    act(() => { changeInventory(store.dispatch, 'Wood', 5); });   // Stone Furnace research: 5 Wood
    expect(ring()).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Research (1 ready)' })).toBeInTheDocument();
  });

  test('post-lab: while no lab research is selected', () => {
    const store = labStore();
    render(<Provider store={store}><ResearchScreen /></Provider>);
    expect(ring()).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Research (no research selected)' })).toBeInTheDocument();
    act(() => { store.dispatch(startResearch('automation1')); });
    expect(ring()).toBeNull();
  });
});

test('lab research pack tiles count down the packs still needed (2026-12-19)', () => {
  const store = labStore();
  render(<Provider store={store}><Research /></Provider>);
  expect(screen.getByRole('img', { name: 'Red Science: 75 still needed' })).toBeInTheDocument();   // Green Science: 75 x 1
  expect(screen.getByRole('progressbar', { name: 'Green Science progress' })).toBeInTheDocument();
  const tens = () => screen.getAllByRole('img', { name: 'Red Science: 10 still needed' }).length;  // Automation and others: 10 x 1
  const before = tens();
  act(() => {
    store.dispatch(startResearch('automation1'));
    store.dispatch(simulateTicks(1));             // the one lab takes 1 pack and starts a unit
  });
  expect(screen.getByRole('img', { name: 'Red Science: 9 still needed' })).toHaveTextContent('9');
  expect(tens()).toBe(before - 1);                // only Automation's tile changed
});

test('lab research cards show the research icon and what it unlocks (2026-12-19)', () => {
  const store = labStore();
  store.dispatch({ type: 'unlockables/setVisibility', payload: { key: 'steelTools', isVisible: true } });
  render(<Provider store={store}><Research /></Provider>);
  expect(screen.getByRole('img', { name: 'Unlocks Long Inserter' })).toBeInTheDocument();   // Automation
  expect(screen.getByRole('img', { name: 'Unlocks Steel' })).toBeInTheDocument();           // Steel Processing
  expect(screen.getByRole('img', { name: 'Unlocks Hammer lasts 5× as long' })).toHaveTextContent('5×');   // Steel Tools
});

test('pre-lab research cards show what they require as item tiles, like the lab cards (2026-12-19)', () => {
  const store = makeSite1Store();
  render(<Provider store={store}><Research /></Provider>);
  const tile = screen.getByRole('img', { name: '5 Wood' });                     // Stone Furnace costs 5 Wood
  expect(tile).toHaveTextContent('5');
  const card = screen.getByRole('button', { name: /^Stone Furnace.*Requires 5 Wood$/ });   // the whole card is the button
  expect(card).toBeDisabled();                                                  // no Wood yet
  act(() => { store.dispatch(incrementOreCount({ itemName: 'Wood', amount: 5 })); });
  expect(card).toBeEnabled();
});
