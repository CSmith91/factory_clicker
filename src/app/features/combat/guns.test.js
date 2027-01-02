// The Submachine Gun, Shotgun and Shotgun Shells (2027-01-02, D25 proposals). A gun fires only
// its own ammo category; a shell's 12 pellets spread over the enemies, weakest first.
import { makeStore, rootReducer } from '../../store';
import { pelletTargets } from './damage';
import { shotCooldownTicks } from './bonuses';
import { equip, loadAmmo, firesAmmo, ammoFor } from '../player/playerThunks';
import { weaponBlocker } from '../sites/sitesThunks';
import { addSwarm } from '../swarms/swarmsSlice';
import { fightBack } from '../swarms/swarms';
import { addDefence, loadTurretAmmo } from '../defences/defencesThunks';
import { changeInventory } from '../../inventory';
import { incrementIngredientIdleCount } from '../ingredients/ingredientsSlice';

const MAG = 'Firearm Magazine';
const SHELLS = 'Shotgun Shells';
const world = ({ weapon = null, ammo = null } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  return makeStore({
    ...initial,
    player: { ...initial.player, weapon, ammo: ammo ? { item: ammo, count: 2, rounds: 10 } : initial.player.ammo },
  });
};
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);

test('pellets: one per enemy, weakest first, wrapping round', () => {
  expect(pelletTargets([15, 5, 10], 7)).toEqual([1, 2, 0, 1, 2, 0, 1]);
  expect(pelletTargets([15, 5], 1)).toEqual([1]);          // a round of bullets: the weakest
  expect(pelletTargets([], 12)).toEqual([]);
});

test('each gun fires its own category: bullets for the Pistol, SMG and Gun Turret; shells for the Shotgun', () => {
  expect(['Pistol', 'Submachine Gun', 'Gun Turret', 'Shotgun'].map(g => ammoFor(g))).toEqual([[MAG], [MAG], [MAG], [SHELLS]]);
  expect([firesAmmo('Shotgun', MAG), firesAmmo('Pistol', SHELLS), firesAmmo('Shotgun', SHELLS)]).toEqual([false, false, true]);
});

test('the SMG fires 10 a second (2 ticks) and the Shotgun 1 (20 ticks)', () => {
  expect(shotCooldownTicks(world({ weapon: 'Submachine Gun' }).getState())).toBe(2);
  expect(shotCooldownTicks(world({ weapon: 'Shotgun' }).getState())).toBe(20);
});

test('the wrong ammo: refused in the slot, and a gun holding it will not fire', () => {
  const store = world({ weapon: 'Pistol' });
  changeInventory(store.dispatch, SHELLS, 1);
  store.dispatch(loadAmmo(SHELLS));
  expect(alerts(store)).toContain('The Pistol fires Firearm Magazines.');
  expect(store.getState().player.ammo.count).toBe(0);

  const mismatched = world({ weapon: 'Shotgun', ammo: MAG });
  expect(weaponBlocker(mismatched.getState(), 'fight back')).toBe('The Shotgun fires Shotgun Shells. Load them to fight back.');
});

test('equipping a gun that cannot fire the loaded ammo is allowed, with a warning', () => {
  const store = world({ ammo: MAG });
  changeInventory(store.dispatch, 'Shotgun', 1);
  store.dispatch(incrementIngredientIdleCount({ itemName: 'Shotgun', amount: 1 }));
  store.dispatch(equip('Shotgun'));
  expect(store.getState().player.weapon).toBe('Shotgun');
  expect(alerts(store)).toContain("The Shotgun fires Shotgun Shells: the Firearm Magazines in your ammo slot won't fit it.");
});

test('Gun Turrets refuse shotgun shells', () => {
  const store = world();
  changeInventory(store.dispatch, 'Gun Turret', 1);
  store.dispatch(addDefence('site:1', 'Gun Turret'));
  changeInventory(store.dispatch, SHELLS, 1);
  store.dispatch(loadTurretAmmo('site:1', SHELLS));
  expect(alerts(store)).toContain('Gun Turrets fire Firearm Magazines.');
});

test('Fight Back with the Shotgun: 12 pellets of 5 spread over a swarm, weakest first', () => {
  const store = world({ weapon: 'Shotgun', ammo: SHELLS });
  store.dispatch(addSwarm({ enemy: 'Small Biter', biters: [15, 15, 15, 15, 4], loc: 'site:1', where: 'Site #1' }));
  store.dispatch(fightBack(1));
  // order 4, then the 15s: the 4 and the first 15 get 3 pellets each (both die), the rest 2 (15 - 10)
  expect(store.getState().swarms.list[0].enemies.map(e => e.hp)).toEqual([5, 5, 5]);
  expect(store.getState().player.ammo).toMatchObject({ count: 2, rounds: 9 });
});
