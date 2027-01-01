// Turret ammo (D53 step 3): one magazine slot per place, shared by its turrets, holding
// turrets x TURRET_AMMO_PER_TURRET (10, accepted D25). Loaded by hand or by inserters,
// which check it before anything else and fill it to 20%.
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../../store';
import { makeSite1Store, electrify } from '../../../testUtils';
import { simulateTick, simulateTicks } from '../../engine/simulateTick';
import { changeInventory } from '../../inventory';
import { repeatAction } from '../../repeatAction';
import { unlock } from '../ingredients/ingredientsSlice';
import { unlockItem } from '../research/researchSlice';
import { chooseMachineType, chooseRecipe, addMachineToSite } from '../sites/sitesThunks';
import { addInserter, inserterGroup, swingWork } from '../inserters/insertersThunks';
import { siteKey, patchNeedsInserters } from '../inserters/locations';
import { addDrill } from '../drills/drillsThunks';
import {
  addDefence, removeDefence, loadTurretAmmo, unloadTurretAmmo, turretAmmoLimit,
} from './defencesThunks';
import { defencesAt } from './defencesSlice';
import { TURRET_AMMO_PER_TURRET } from '../../../data/enemies';
import Defences from '../../../Components/Defences';

const TURRET = 'Gun Turret';
const MAG = 'Firearm Magazine';
const PATCH = 'patch:Stone';
const SITE = siteKey(1);
const count = (store, name) => store.getState().ingredients[name].count;
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);
const ammoAt = (store, loc) => defencesAt(store.getState(), loc).ammo;

const withTurrets = (turrets, magazines, loc = PATCH, store = makeStore()) => {
  changeInventory(store.dispatch, TURRET, turrets);
  changeInventory(store.dispatch, MAG, magazines);
  for (let i = 0; i < turrets; i++) store.dispatch(addDefence(loc, TURRET));
  return store;
};

describe('loading by hand', () => {
  test('the slot holds 10 magazines per turret (accepted D25)', () => {
    expect(TURRET_AMMO_PER_TURRET).toBe(10);
    const store = withTurrets(2, 0);
    expect(turretAmmoLimit(store.getState(), PATCH)).toBe(20);
    expect(turretAmmoLimit(store.getState(), 'patch:Coal')).toBe(0);
  });

  test('magazines go in one at a time, up to the limit; whole ones come back out', () => {
    const store = withTurrets(1, 12);
    store.dispatch(repeatAction(() => loadTurretAmmo(PATCH, MAG), 10));
    expect(ammoAt(store, PATCH)).toEqual({ item: MAG, count: 10, rounds: 10 });
    expect(count(store, MAG)).toBe(2);

    store.dispatch(loadTurretAmmo(PATCH, MAG));
    expect(alerts(store)).toContain(`Cannot add more ${MAG}, limit reached.`);
    expect(ammoAt(store, PATCH).count).toBe(10);

    store.dispatch(unloadTurretAmmo(PATCH, MAG));
    expect(ammoAt(store, PATCH).count).toBe(9);
    expect(count(store, MAG)).toBe(3);
  });

  test('none in the inventory: refused with an alert; no turrets: nothing fits', () => {
    const store = withTurrets(1, 0);
    store.dispatch(loadTurretAmmo(PATCH, MAG));
    expect(alerts(store)).toContain(`Not enough ${MAG}`);
    changeInventory(store.dispatch, MAG, 1);
    store.dispatch(loadTurretAmmo('patch:Coal', MAG));
    expect(alerts(store)).toContain(`Cannot add more ${MAG}, limit reached.`);
  });

  test('the last turret taken off gives its magazines back; a destroyed one loses them', () => {
    const store = withTurrets(2, 5);
    for (let i = 0; i < 5; i++) store.dispatch(loadTurretAmmo(PATCH, MAG));
    store.dispatch(removeDefence(PATCH, TURRET));
    expect(ammoAt(store, PATCH).count).toBe(5);             // one turret still uses them
    store.dispatch(removeDefence(PATCH, TURRET));
    expect(count(store, MAG)).toBe(5);
    expect(store.getState().defences.byLoc[PATCH]).toBeUndefined();

    const lost = withTurrets(1, 3);
    for (let i = 0; i < 3; i++) lost.dispatch(loadTurretAmmo(PATCH, MAG));
    lost.dispatch(removeDefence(PATCH, TURRET, { destroy: true }));
    expect(count(lost, MAG)).toBe(0);
    expect(ammoAt(lost, PATCH).count).toBe(0);
  });
});

describe('inserters load turret ammo first', () => {
  // Site 1 smelting Iron Plate with 1 Stone Furnace, one electric Inserter and 1 Gun Turret.
  const defendedSite = () => {
    const store = makeSite1Store();
    store.dispatch(unlock({ itemName: 'Stone Furnace' }));
    store.dispatch(unlock({ itemName: 'Iron Plate' }));
    changeInventory(store.dispatch, 'Stone Furnace', 1);
    changeInventory(store.dispatch, 'Inserter', 1);
    store.dispatch(chooseMachineType(1, 'Stone Furnace'));
    store.dispatch(chooseRecipe(1, 'Iron Plate'));
    store.dispatch(addMachineToSite(1));
    store.dispatch(addInserter(SITE, 'Inserter'));
    electrify(store, SITE);
    return withTurrets(1, 5, SITE, store);
  };

  test('ammo before fuel and input, topped up to 20% of the slot (2 of 10), then the rest', () => {
    const store = defendedSite();
    changeInventory(store.dispatch, 'Wood', 5);
    changeInventory(store.dispatch, 'Iron Ore', 5);
    const swing = () => inserterGroup(store.getState(), SITE, 'Inserter').swing;

    store.dispatch(simulateTick());
    expect(swing()).toMatchObject({ target: 'ammo', item: MAG, amount: 1 });
    store.dispatch(simulateTicks(swingWork('Inserter')));
    expect(ammoAt(store, SITE)).toEqual({ item: MAG, count: 1, rounds: 10 });
    expect(swing()).toMatchObject({ target: 'ammo', item: MAG });

    store.dispatch(simulateTicks(swingWork('Inserter')));
    expect(ammoAt(store, SITE).count).toBe(2);
    expect(swing()?.target).not.toBe('ammo');               // 20% reached: on to the furnace
    expect(count(store, MAG)).toBe(3);
  });

  test('a patch with turrets but no burner drills still gets its ammo', () => {
    const store = withTurrets(1, 5);
    changeInventory(store.dispatch, 'Burner Inserter', 1);
    changeInventory(store.dispatch, 'Wood', 1);
    store.dispatch(addInserter(PATCH, 'Burner Inserter'));
    store.dispatch(simulateTick());                           // first it fuels itself
    store.dispatch(simulateTicks(swingWork('Burner Inserter')));
    expect(inserterGroup(store.getState(), PATCH, 'Burner Inserter').swing)
      .toMatchObject({ target: 'ammo', item: MAG });
    store.dispatch(simulateTicks(swingWork('Burner Inserter')));
    expect(ammoAt(store, PATCH).count).toBe(1);
  });
});

describe('the Inserters rows on a patch show only when it has something to feed (user\'s rule)', () => {
  test('electric drills only: hidden; burner drills or turrets: shown', () => {
    const store = makeStore();
    expect(patchNeedsInserters(store.getState(), 'Stone')).toBe(false);
    changeInventory(store.dispatch, 'Electric Drill', 1);
    store.dispatch(addDrill('Stone', 'Electric Drill'));
    expect(patchNeedsInserters(store.getState(), 'Stone')).toBe(false);

    changeInventory(store.dispatch, 'Burner Drill', 1);
    store.dispatch(addDrill('Stone', 'Burner Drill'));
    expect(patchNeedsInserters(store.getState(), 'Stone')).toBe(true);
  });

  test('a water patch shows them once a Gun Turret goes on; placed inserters keep them showing', () => {
    const store = withTurrets(1, 0, 'patch:Water');
    expect(patchNeedsInserters(store.getState(), 'Water')).toBe(true);
    changeInventory(store.dispatch, 'Burner Inserter', 1);
    store.dispatch(addInserter('patch:Water', 'Burner Inserter'));
    store.dispatch(removeDefence('patch:Water', TURRET));
    expect(patchNeedsInserters(store.getState(), 'Water')).toBe(true);   // so it can be taken off
  });
});

test('the Defences section shows the ammo slot under the turrets once one is placed', () => {
  const store = withTurrets(0, 3);
  changeInventory(store.dispatch, TURRET, 1);
  store.dispatch(unlockItem('turrets'));
  store.dispatch(unlock({ itemName: MAG }));
  render(<Provider store={store}><Defences loc={PATCH} /></Provider>);
  const section = screen.getByLabelText(`Defences at ${PATCH}`);
  const load = `Load ${MAG} into the turrets at ${PATCH}`;
  expect(within(section).queryByRole('button', { name: load })).not.toBeInTheDocument();

  fireEvent.click(within(section).getByRole('button', { name: `Add ${TURRET} to ${PATCH}` }));
  fireEvent.click(within(section).getByRole('button', { name: load }));
  expect(section).toHaveTextContent('1 / 10');
  expect(within(section).getByRole('meter', { name: `Rounds left in the current ${MAG}` }))
    .toHaveAttribute('aria-valuenow', '10');
});
