// Shoot Trees revamp (D56): trees a shot per gun, the ammo rule, and the kit's gun cycle with
// the ammo auto-swap (a part-fired magazine is kept aside and comes back).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { changeInventory, itemCount } from '../../inventory';
import { newSite } from './sitesSlice';
import { unlock } from '../ingredients/ingredientsSlice';
import { unlockItem } from '../research/researchSlice';
import { setRaid } from '../raid/raidSlice';
import { equip, loadAmmo, cycleWeapon } from '../player/playerThunks';
import { shootTrees, treesPerShot } from './sitesThunks';
import { shotCooldownTicks } from '../combat/bonuses';
import { INGREDIENT_DEFS } from '../../../data/items';
import Site from '../../../Components/Site';

const MAG = 'Firearm Magazine';
const SHELLS = 'Shotgun Shells';
const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const player = (store) => store.getState().player;
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);

// Row 2 found (sites 4-6 tree-blocked), the kit unlocked. `guns` owned; `equipped` worn, with
// `magazines` of `ammo` loaded.
const base = ({ guns = ['Pistol'], equipped = 'Pistol', ammo = MAG, magazines = 1, inventory = {} } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const extra = [4, 5, 6].map(id => newSite({ id, blocked: true }));
  const store = makeStore({ ...initial, sites: { ...initial.sites, list: [...initial.sites.list, ...extra] } });
  store.dispatch(unlockItem('metalwork1'));
  [...guns, MAG, SHELLS].forEach(n => store.dispatch(unlock({ itemName: n })));
  give(store, Object.fromEntries(guns.map(g => [g, 1])));
  if (equipped) store.dispatch(equip(equipped));
  if (magazines) {
    give(store, { [ammo]: magazines });
    for (let i = 0; i < magazines; i++) store.dispatch(loadAmmo(ammo));
  }
  give(store, inventory);
  return store;
};

test('trees a shot: Pistol 2, SMG 2, Shotgun 12', () => {
  expect([treesPerShot('Pistol', MAG), treesPerShot('Submachine Gun', MAG), treesPerShot('Shotgun', SHELLS)]).toEqual([2, 2, 12]);
});

test('better ammo clears more, in proportion to its damage against the standard ammo, rounded down', () => {
  INGREDIENT_DEFS['Test Rounds'] = { slot: 'ammo', ammoCategory: 'bullet', damage: 7.5, magazineSize: 10 };
  INGREDIENT_DEFS['Test Pellets'] = { slot: 'ammo', ammoCategory: 'shotgunShell', damage: 6, magazineSize: 10 };
  try {
    expect(treesPerShot('Pistol', 'Test Rounds')).toBe(3);       // 2 x 7.5 / 5
    expect(treesPerShot('Shotgun', 'Test Pellets')).toBe(14);     // 12 x 6 / 5 = 14.4, rounded down
  } finally {
    delete INGREDIENT_DEFS['Test Rounds'];
    delete INGREDIENT_DEFS['Test Pellets'];
  }
});

test('a Shotgun shot clears 12 trees for 12 Wood and one shell, then cools down for 1 s', () => {
  const store = base({ guns: ['Shotgun'], equipped: 'Shotgun', ammo: SHELLS });
  store.dispatch(shootTrees(5));
  expect(store.getState().sites.list.find(s => s.id === 5).clearProgress).toBe(12);
  expect(store.getState().ores.Wood.count).toBe(12);
  expect(player(store).ammo).toMatchObject({ item: SHELLS, count: 1, rounds: 9 });
  expect(shotCooldownTicks(store.getState())).toBe(20);
});

test('the cycle swaps the ammo: whole magazines back, a part-fired one kept aside, then restored', () => {
  const store = base({ guns: ['Pistol', 'Shotgun'], magazines: 3, inventory: { [SHELLS]: 5 } });
  store.dispatch(shootTrees(5));                                          // 3 magazines, the top one on 9
  store.dispatch(cycleWeapon(1));
  expect(player(store)).toMatchObject({ weapon: 'Shotgun', ammo: { item: SHELLS, count: 3, rounds: 10 }, spareRounds: { [MAG]: 9 } });
  expect([itemCount(store.getState(), MAG), itemCount(store.getState(), SHELLS)]).toEqual([2, 2]);
  expect(store.getState().ingredients.Pistol.idleCount).toBe(1);

  store.dispatch(cycleWeapon(-1));                                        // back: the spare first, then 2 whole
  expect(player(store)).toMatchObject({ weapon: 'Pistol', ammo: { item: MAG, count: 3, rounds: 9 }, spareRounds: {} });
  expect([itemCount(store.getState(), MAG), itemCount(store.getState(), SHELLS)]).toEqual([0, 5]);
});

test('guns that fire the same ammo keep it loaded', () => {
  const store = base({ guns: ['Pistol', 'Submachine Gun'], magazines: 2 });
  store.dispatch(cycleWeapon(1));
  expect(player(store)).toMatchObject({ weapon: 'Submachine Gun', ammo: { item: MAG, count: 2 } });
});

test('no cycling while a raid is under way', () => {
  const store = base({ guns: ['Pistol', 'Shotgun'] });
  store.dispatch(setRaid({ siteId: 7, where: 'Site #7', nests: [], units: [], worms: [] }));
  store.dispatch(cycleWeapon(1));
  expect(player(store).weapon).toBe('Pistol');
  expect(alerts(store)).toContain('Your gun is busy with the raid.');
});

test('the Shoot row shows the cycle once a second gun is owned, and says what a shot clears', () => {
  const one = base();
  const { unmount } = render(<Provider store={one}><Site siteId={5} /></Provider>);
  expect(screen.queryByRole('button', { name: 'Next gun' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Shoot trees' })).toHaveAttribute('title', 'Shoot trees with the Pistol: 2 trees and 2 Wood a shot');
  unmount();

  const two = base({ guns: ['Pistol', 'Shotgun'], inventory: { [SHELLS]: 2 } });
  render(<Provider store={two}><Site siteId={5} /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: 'Next gun' }));
  expect(screen.getByText('Shotgun')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Shoot trees' })).toHaveAttribute('title', 'Shoot trees with the Shotgun: 12 trees and 12 Wood a shot');
});
