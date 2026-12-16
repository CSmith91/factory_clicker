// Pipe Lanes: a Power site's water connection (Phase 8 stage 8.5).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { getStorageLimit } from '../../selectors';
import { makeSite1Store } from '../../../testUtils';
import { unlock } from '../ingredients/ingredientsSlice';
import { unlock as unlockOre } from '../ores/oresSlice';
import { unlockItem } from '../research/researchSlice';
import { choosePower, addMachineToSite, loadSite, repurposeSite, siteStatus } from '../sites/sitesThunks';
import { addPump } from '../pumps/pumpsThunks';
import { BELT_TYPES } from '../bus/busThunks';
import { attachPipeLane, detachPipeLane, isPiped, hasWater } from './attachmentsThunks';
import Site from '../../../Components/Site';

const site1 = (store) => store.getState().sites.list[0];
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;
const idle = (store, name) => store.getState().ingredients[name].idleCount;

// Site 1 as a Power site with a fuelled Boiler; Pipe Lanes and Offshore Pumps owned
const pipedStore = ({ lanes = 2, pumps = 1 } = {}) => {
  const store = makeSite1Store();
  store.dispatch(unlockItem('boiler'));
  ['Boiler', 'Steam Engine', 'Pipe Lane', 'Offshore Pump'].forEach(itemName => store.dispatch(unlock({ itemName })));
  store.dispatch(unlockOre({ itemName: 'Water' }));
  changeInventory(store.dispatch, 'Boiler', 1);
  changeInventory(store.dispatch, 'Pipe Lane', lanes);
  changeInventory(store.dispatch, 'Offshore Pump', pumps);
  changeInventory(store.dispatch, 'Wood', 5);
  store.dispatch(choosePower(1));
  store.dispatch(addMachineToSite(1));
  store.dispatch(loadSite(1, 'Wood'));
  return store;
};

test('Pipe Lane data: idle pool and an ownership cap of 4, but never a belt on the belt bus', () => {
  expect(BELT_TYPES).not.toContain('Pipe Lane');
  expect(getStorageLimit(makeStore().getState().storage, 'Pipe Lane')).toBe(4);
  const store = makeStore();
  changeInventory(store.dispatch, 'Pipe Lane', 2);
  expect(store.getState().ingredients['Pipe Lane']).toMatchObject({ count: 2, idleCount: 2 });
});

test('without its Pipe Lane the site shows "no water"; with it (and a pump), boilers have water (8.5 acceptance)', () => {
  const store = pipedStore();
  const glow = () => siteStatus(store.getState(), site1(store));
  store.dispatch(addPump('Water', 'Offshore Pump'));
  expect(isPiped(store.getState(), 1)).toBe(false);
  expect(glow()).toBe('inputReq');

  store.dispatch(attachPipeLane(1));
  expect(isPiped(store.getState(), 1)).toBe(true);
  expect(hasWater(store.getState(), 1)).toBe(true);
  expect(glow()).toBe('outputFull');   // amber: ready, no power demand yet
  expect(idle(store, 'Pipe Lane')).toBe(1);

  store.dispatch(detachPipeLane(1));
  expect(glow()).toBe('inputReq');
  expect(idle(store, 'Pipe Lane')).toBe(2);
});

test('piped but no pump on the Water patch: still no water', () => {
  const store = pipedStore();
  store.dispatch(attachPipeLane(1));
  expect(hasWater(store.getState(), 1)).toBe(false);
  expect(siteStatus(store.getState(), site1(store))).toBe('inputReq');
});

test('only the lanes a site needs can be attached (1), and only from the idle pool', () => {
  const store = pipedStore();
  store.dispatch(attachPipeLane(1));
  store.dispatch(attachPipeLane(1));
  expect(store.getState().attachments['site:1']).toEqual({ 'Pipe Lane': 1 });
  expect(lastAlert(store)).toBe('This site already has the 1 Pipe Lane it needs.');

  const none = pipedStore({ lanes: 0 });
  none.dispatch(attachPipeLane(1));
  expect(lastAlert(none)).toBe('No idle Pipe Lanes');
});

test('Pipe Lanes only attach to Power sites', () => {
  const store = makeSite1Store();
  changeInventory(store.dispatch, 'Pipe Lane', 1);
  store.dispatch(attachPipeLane(1));   // site 1 is empty
  expect(store.getState().attachments).toEqual({});
});

test('a site with a Pipe Lane attached cannot be repurposed', () => {
  const store = pipedStore();
  store.dispatch(attachPipeLane(1));
  store.dispatch({ type: 'sites/takeMachine', payload: 1 });   // boiler gone; the lane is still there
  store.dispatch(repurposeSite(1));
  expect(lastAlert(store)).toBe('Remove every machine, inserter and Pipe Lane from this site first.');
});

test('attachments are saved; an old save without them loads with none', () => {
  const store = pipedStore();
  store.dispatch(attachPipeLane(1));
  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  expect(saved.attachments).toEqual({ 'site:1': { 'Pipe Lane': 1 } });
  const { attachments, ...oldSave } = saved;
  expect(mergeSaved(rootReducer(undefined, { type: 'init' }), oldSave).attachments).toEqual({});
});

test('Power site panel: a Water connection stepper and a note saying what is missing', () => {
  const store = pipedStore();
  render(<Provider store={store}><Site siteId={1} /></Provider>);
  expect(screen.getByText('No water: attach a Pipe Lane to connect the Water patch.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add Pipe Lane' }));
  expect(screen.getByText('No water: place an Offshore Pump on the Water patch.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove Pipe Lane' }));
  expect(screen.getByText('(2 idle)')).toBeInTheDocument();
});

test('every lane item has its own sprite (the images.js key must be the item name)', () => {
  const { getImage } = require('../../../Components/Images/images');
  const placeholder = getImage('No such item');
  for (const name of ['Belt Lane', 'Fast Belt Lane', 'Express Belt Lane', 'Pipe Lane']) {
    expect([name, getImage(name)]).not.toEqual([name, placeholder]);
  }
});
