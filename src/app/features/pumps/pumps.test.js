// Offshore pumps on the Water patch (Phase 8 stage 8.3).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { addPump, removePump, fluidSupply, spareFluid, spareFraction, gaugeFraction, pumpCount, PUMP_TYPES } from './pumpsThunks';
import { changeInventory } from '../../inventory';
import { unlock } from '../ingredients/ingredientsSlice';
import { unlock as unlockOre } from '../ores/oresSlice';
import { serialize, mergeSaved } from '../../persistence';
import Patches from '../../../Components/Patches';
import Inventory from '../../../Components/Inventory';

// A store with Water unlocked (the "Pump water" research) and some idle pumps
const waterStore = (pumps = 2) => {
  const store = makeStore();
  store.dispatch(unlockOre({ itemName: 'Water' }));
  store.dispatch(unlock({ itemName: 'Offshore Pump' }));
  changeInventory(store.dispatch, 'Offshore Pump', pumps);   // also fills the idle pool
  return store;
};
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;

test('the Offshore Pump is the only pump type (fluidOut, no fluidIn: the Boiler is not a pump)', () => {
  expect(PUMP_TYPES).toEqual(['Offshore Pump']);
});

test('placing 1 pump gives 1200 water/s; removing it gives 0 (8.3 acceptance)', () => {
  const store = waterStore();
  store.dispatch(addPump('Water', 'Offshore Pump'));
  expect(fluidSupply(store.getState(), 'Water')).toBe(1200);
  expect(spareFluid(store.getState(), 'Water')).toBe(1200);
  expect(store.getState().ingredients['Offshore Pump'].idleCount).toBe(1);

  store.dispatch(removePump('Water', 'Offshore Pump'));
  expect(spareFluid(store.getState(), 'Water')).toBe(0);
  expect(store.getState().ingredients['Offshore Pump'].idleCount).toBe(2);
});

test('no cap: every idle pump can be placed; with none idle, the drills alert', () => {
  const store = waterStore(3);
  for (let i = 0; i < 4; i++) store.dispatch(addPump('Water', 'Offshore Pump'));
  expect(pumpCount(store.getState(), 'Water', 'Offshore Pump')).toBe(3);
  expect(spareFluid(store.getState(), 'Water')).toBe(3600);
  expect(lastAlert(store)).toBe('No idle Offshore Pumps');
});

test('a pump cannot go on a patch it does not pump (Crude Oil), and removing from none does nothing', () => {
  const store = waterStore();
  store.dispatch(addPump('Crude Oil', 'Offshore Pump'));
  store.dispatch(removePump('Water', 'Offshore Pump'));
  expect(store.getState().pumps).toEqual({});
  expect(store.getState().ingredients['Offshore Pump'].idleCount).toBe(2);
});

test('pumps are saved, and an old save without pumps loads with none', () => {
  const store = waterStore();
  store.dispatch(addPump('Water', 'Offshore Pump'));
  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  expect(saved.pumps).toEqual({ Water: { 'Offshore Pump': 1 } });

  const initial = rootReducer(undefined, { type: 'init' });
  const { pumps, ...oldSave } = saved;
  expect(mergeSaved(initial, oldSave).pumps).toEqual({});
});

test('Water card: a non-clickable spare-per-second tile, a pump stepper, and Water is not in Stock', () => {
  const store = waterStore();
  render(<Provider store={store}><Patches /><Inventory /></Provider>);
  expect(screen.getByText('infinite')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Bank Water' })).not.toBeInTheDocument();
  const tile = screen.getByRole('status', { name: 'Water spare per second' });
  expect(tile).toHaveTextContent('0/s');
  expect(tile).toHaveAttribute('data-fill', '0');   // no pumps: an empty gauge

  fireEvent.click(screen.getByRole('button', { name: 'Add Offshore Pump to Water' }));
  expect(tile).toHaveTextContent('1,200/s');
  expect(tile).toHaveAttribute('data-fill', '1');   // nothing drawn yet: all capacity spare, full blue
  expect(screen.getByText('(1 idle)')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Remove Offshore Pump from Water' }));
  expect(tile).toHaveTextContent('0/s');

  expect(screen.queryByTitle('Water')).not.toBeInTheDocument();   // no Stock tile for a fluid
});

test('before "Pump water" is researched, the pump stepper is hidden', () => {
  const store = makeStore();
  store.dispatch(unlockOre({ itemName: 'Water' }));
  render(<Provider store={store}><Patches /></Provider>);
  expect(screen.queryByRole('button', { name: 'Add Offshore Pump to Water' })).not.toBeInTheDocument();
});

test('the gauge fill is spare ÷ pump capacity: half drawn = half blue', () => {
  const store = waterStore();
  expect(spareFraction(store.getState(), 'Water')).toBe(0);   // no pumps: empty
  store.dispatch(addPump('Water', 'Offshore Pump'));
  expect(spareFraction(store.getState(), 'Water')).toBe(1);   // nothing drawn yet: full
  // Draw is 0 until boilers connect (8.5/8.6); the maths for when they do:
  expect(gaugeFraction(600, 1200)).toBe(0.5);
  expect(gaugeFraction(300, 1200)).toBe(0.25);
  expect(gaugeFraction(-100, 1200)).toBe(0);                  // over-drawn never goes below empty
});
