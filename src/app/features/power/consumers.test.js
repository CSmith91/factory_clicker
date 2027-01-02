// Poles and the first consumers (Phase 8 stage 8.7).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../../store';
import { simulateTick, simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { getStorageLimit } from '../../selectors';
import { electrify, makeSite1Store } from '../../../testUtils';
import { unlock } from '../ingredients/ingredientsSlice';
import { addDrill, drillStatus } from '../drills/drillsThunks';
import { addInserter, inserterGroup } from '../inserters/insertersThunks';
import { applyResearch } from '../research/researchThunks';
import { chooseMachineType, chooseRecipe, addMachineToSite, repurposeSite } from '../sites/sitesThunks';
import { attachPoleLane, detachPoleLane } from '../attachments/attachmentsThunks';
import { BELT_TYPES } from '../belts/beltsThunks';
import { changeTestLoad } from './powerSlice';
import { isPowered, consumerDemand, needsPowerConnection } from './consumers';
import { removeDrill } from '../drills/drillsThunks';
import { setPurpose } from '../sites/sitesSlice';
import { act } from '@testing-library/react';
import Patches from '../../../Components/Patches';

const STONE = 'patch:Stone';
const bank = (store) => store.getState().patches.banks.Stone || 0;
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;

// An Electric Drill on the Stone patch (1 s ÷ speed 0.5 = 40 ticks a cycle)
const drillStore = () => {
  const store = makeStore();
  changeInventory(store.dispatch, 'Electric Drill', 1);
  store.dispatch(addDrill('Stone', 'Electric Drill'));
  return store;
};

test('Pole Lane data: idle pool and a cap of 4, never a belt', () => {
  expect(BELT_TYPES).not.toContain('Pole Lane');
  expect(getStorageLimit(makeStore().getState().storage, 'Pole Lane')).toBe(4);
  const store = makeStore();
  changeInventory(store.dispatch, 'Pole Lane', 2);
  expect(store.getState().ingredients['Pole Lane']).toMatchObject({ count: 2, idleCount: 2 });
});

test('an Electric Drill with no Pole Lane does nothing and flashes red (Q8.8: no grace)', () => {
  const store = drillStore();
  store.dispatch(simulateTicks(100));
  expect(bank(store)).toBe(0);
  expect(drillStatus(store.getState(), 'Stone', 'Electric Drill')).toBe('fuelReq');
});

test('on a pole-connected, powered patch it mines at full speed and draws 90 kW while working (8.7 acceptance)', () => {
  const store = drillStore();
  electrify(store, STONE);
  expect(isPowered(store.getState(), STONE)).toBe(true);
  store.dispatch(simulateTicks(41));          // 1 tick to start, 40 of work
  expect(bank(store)).toBe(1);
  expect(consumerDemand(store.getState())).toBe(90);
  expect(store.getState().power.satisfaction).toBe(1);
});

test('short of power, it slows in proportion to satisfaction (Q8.2)', () => {
  const store = drillStore();
  electrify(store, STONE);                    // 900 kW capacity
  store.dispatch(changeTestLoad(1710));       // + 90 kW drill = 1,800 kW demand: 50%
  store.dispatch(simulateTicks(41));
  expect(store.getState().power.satisfaction).toBeCloseTo(0.5, 6);
  expect(bank(store)).toBe(0);                // half speed: not done yet
  store.dispatch(simulateTicks(45));
  expect(bank(store)).toBe(1);
});

test('electric inserters at an unconnected site do nothing; burner inserters are unaffected', () => {
  const store = makeSite1Store();
  ['Stone Furnace', 'Iron Plate'].forEach(itemName => store.dispatch(unlock({ itemName })));
  changeInventory(store.dispatch, 'Stone Furnace', 1);
  changeInventory(store.dispatch, 'Inserter', 1);
  changeInventory(store.dispatch, 'Coal', 5);
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(chooseRecipe(1, 'Iron Plate'));
  store.dispatch(addMachineToSite(1));
  store.dispatch(addInserter('site:1', 'Inserter'));
  store.dispatch(simulateTicks(60));
  expect(inserterGroup(store.getState(), 'site:1', 'Inserter').swing).toBeNull();
  expect(store.getState().ores.Coal.count).toBe(5);
});

test('Pole Lanes: from the idle pool, only what is needed, never on a Power site; they block repurposing', () => {
  const store = makeSite1Store();
  changeInventory(store.dispatch, 'Pole Lane', 2);
  store.dispatch(attachPoleLane(STONE));
  store.dispatch(attachPoleLane(STONE));
  expect(store.getState().attachments[STONE]).toEqual({ 'Pole Lane': 1 });
  expect(lastAlert(store)).toBe('This already has the 1 Pole Lane it needs.');

  store.dispatch(attachPoleLane('site:1'));            // site 1 is empty, not active
  expect(store.getState().attachments['site:1']).toBeUndefined();

  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  store.dispatch(attachPoleLane('site:1'));
  store.dispatch(repurposeSite(1));
  expect(lastAlert(store)).toBe('Remove every machine, inserter and lane from this site first.');
  store.dispatch(detachPoleLane('site:1'));
  expect(store.getState().ingredients['Pole Lane'].idleCount).toBe(1);

  const powered = makeStore();
  electrify(powered, STONE);
  changeInventory(powered.dispatch, 'Pole Lane', 1);
  powered.dispatch(attachPoleLane('site:2'));          // site 2 is the Power site
  expect(powered.getState().attachments['site:2']).toEqual({ 'Pipe Lane': 1 });
});

test('research: Small Electric Poles appears with the first power capacity (Q8.13) and reveals drill2 and inserters2', () => {
  const store = makeStore();
  store.dispatch(simulateTick());
  expect(store.getState().unlockables.pole1.isVisible).toBe(false);
  electrify(store, STONE);
  store.dispatch(simulateTicks(2));
  expect(store.getState().unlockables.pole1.isVisible).toBe(true);

  changeInventory(store.dispatch, 'Wire', 50);
  expect(store.dispatch(applyResearch('pole1'))).toBe(true);
  const s = store.getState();
  expect([s.ingredients['Small Electric Pole'].unlocked, s.ingredients['Pole Lane'].unlocked]).toEqual([true, true]);
  expect([s.unlockables.drill2.isVisible, s.unlockables.inserters2.isVisible]).toEqual([true, true]);
});

test('research: Electric Inserters appears once a Burner Inserter is on a site, not on a patch (Q8.5)', () => {
  const store = makeSite1Store();
  changeInventory(store.dispatch, 'Burner Inserter', 2);
  changeInventory(store.dispatch, 'Burner Drill', 1);
  store.dispatch(addDrill('Stone', 'Burner Drill'));
  store.dispatch(addInserter(STONE, 'Burner Inserter'));
  store.dispatch(simulateTick());
  expect(store.getState().unlockables.inserters2.isVisible).toBe(false);

  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  store.dispatch(chooseMachineType(1, 'Stone Furnace'));
  changeInventory(store.dispatch, 'Stone Furnace', 1);
  store.dispatch(addMachineToSite(1));
  store.dispatch(addInserter('site:1', 'Burner Inserter'));
  store.dispatch(simulateTick());
  expect(store.getState().unlockables.inserters2.isVisible).toBe(true);
});

// Power connection box only where power is wanted (user's design, 2026-12-28).
test('patch card: no Power connection until an Electric Drill is there; it stays while a lane is attached', () => {
  const store = makeStore();
  store.dispatch(unlock({ itemName: 'Pole Lane' }));
  changeInventory(store.dispatch, 'Pole Lane', 1);
  render(<Provider store={store}><Patches /></Provider>);
  const addLane = () => screen.queryByRole('button', { name: `Add Pole Lane to ${STONE}` });
  expect(addLane()).not.toBeInTheDocument();            // nothing on the patch uses power

  act(() => {
    changeInventory(store.dispatch, 'Electric Drill', 1);
    store.dispatch(addDrill('Stone', 'Electric Drill'));
  });
  fireEvent.click(addLane());
  expect(store.getState().attachments[STONE]).toEqual({ 'Pole Lane': 1 });

  act(() => { store.dispatch(removeDrill('Stone', 'Electric Drill')); });
  expect(addLane()).toBeInTheDocument();                // a lane is still attached: take it back from here
  act(() => { store.dispatch(detachPoleLane(STONE)); });
  expect(addLane()).not.toBeInTheDocument();
});

test('needsPowerConnection: stone furnace sites and patches only with something electric', () => {
  const store = makeSite1Store();
  store.dispatch(setPurpose({ siteId: 1, purpose: 'furnace', machineType: 'Stone Furnace' }));
  expect(needsPowerConnection(store.getState(), 'site:1')).toBe(false);
  expect(needsPowerConnection(store.getState(), STONE)).toBe(false);

  // One furnace to feed: inserters need room under the band cap (D55, 2 per fed unit).
  store.dispatch(unlock({ itemName: 'Stone Furnace' }));
  changeInventory(store.dispatch, 'Stone Furnace', 1);
  store.dispatch(addMachineToSite(1));
  expect(needsPowerConnection(store.getState(), 'site:1')).toBe(false);   // a stone furnace needs no power
  changeInventory(store.dispatch, 'Burner Inserter', 1);
  store.dispatch(addInserter('site:1', 'Burner Inserter'));
  expect(needsPowerConnection(store.getState(), 'site:1')).toBe(false);   // a burner needs no power

  changeInventory(store.dispatch, 'Inserter', 1);
  store.dispatch(addInserter('site:1', 'Inserter'));
  expect(needsPowerConnection(store.getState(), 'site:1')).toBe(true);    // an electric inserter does
});

test('needsPowerConnection: Assembler, Lab and Electric Furnace sites always, even with no machines', () => {
  for (const [purpose, machineType] of [['assembler', 'Assembling Machine 1'], ['lab', 'Lab'], ['furnace', 'Electric Furnace'], ['furnace', 'Steel Furnace']]) {
    const store = makeSite1Store();
    store.dispatch(setPurpose({ siteId: 1, purpose, machineType }));
    expect([machineType, needsPowerConnection(store.getState(), 'site:1')])
      .toEqual([machineType, machineType !== 'Steel Furnace']);
  }
});
