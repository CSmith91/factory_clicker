// Research bonuses for weapons (2027-01-02): Physical Projectile Damage 1 and Weapon Shooting
// Speed 1, with Factorio's rules, and the Research bonuses box in Weapons, Tools & Repairs.
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { selectResearchBonuses, shotDamage, turretShotDamage, fireRate, shotCooldownTicks, improvedStats } from './bonuses';
import { startShotCooldown, tickShotCooldown } from '../player/playerSlice';
import { addSwarm } from '../swarms/swarmsSlice';
import { fightBack, turretRoundsThisTick } from '../swarms/swarms';
import { ResearchBonuses } from '../../../Components/RepairTools';

const MAG = 'Firearm Magazine';
const TURRET = 'Gun Turret';
const unlocked = (entry) => ({ ...entry, unlocked: true });
// researched: research keys done; items unlocked: Pistol, Firearm Magazine (+ Gun Turret if turret)
const world = ({ researched = [], turret = false } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const unlockables = { ...initial.unlockables };
  for (const key of researched) unlockables[key] = { isVisible: true, unlocked: true };
  const ingredients = { ...initial.ingredients, Pistol: unlocked(initial.ingredients.Pistol), [MAG]: unlocked(initial.ingredients[MAG]) };
  if (turret) ingredients[TURRET] = unlocked(initial.ingredients[TURRET]);
  return makeStore({
    ...initial, unlockables, ingredients,
    player: { ...initial.player, weapon: 'Pistol', ammo: { item: MAG, count: 2, rounds: 10 } },
  });
};
const DAMAGE = 'physicalProjectileDamage1';
const SPEED = 'weaponShootingSpeed1';

test('no research: base values, nothing improved', () => {
  const state = world({ turret: true }).getState();
  expect(selectResearchBonuses(state)).toEqual({ ammoDamage: {}, turretDamage: {}, shootingSpeed: {} });
  expect([shotDamage(state, MAG), turretShotDamage(state, MAG, TURRET)]).toEqual([5, 5]);
  expect([fireRate(state, 'Pistol'), fireRate(state, TURRET), shotCooldownTicks(state)]).toEqual([4, 10, 5]);
  expect(improvedStats(state)).toEqual([]);
});

test('Physical Projectile Damage 1: bullets +10%, and a Gun Turret gets its own +10% on top (5 x 1.1 x 1.1)', () => {
  const state = world({ researched: [DAMAGE], turret: true }).getState();
  expect(shotDamage(state, MAG)).toBeCloseTo(5.5);
  expect(turretShotDamage(state, MAG, TURRET)).toBeCloseTo(6.05);
  expect(fireRate(state, 'Pistol')).toBe(4);
  expect(selectResearchBonuses(state).ammoDamage).toEqual({ bullet: 0.1, shotgunShell: 0.1 });
});

test('Weapon Shooting Speed 1: the Pistol fires 4.4 a second and turrets 11', () => {
  const state = world({ researched: [SPEED] }).getState();
  expect(fireRate(state, 'Pistol')).toBeCloseTo(4.4);
  expect(fireRate(state, TURRET)).toBeCloseTo(11);
  expect(shotCooldownTicks(state)).toBeCloseTo(20 / 4.4);
  const rounds = Array.from({ length: 20 }, (_, i) => turretRoundsThisTick(1, i + 1, fireRate(state, TURRET)));
  expect(rounds.reduce((a, b) => a + b)).toBe(11);
});

test('a fractional cooldown carries its leftover into the next shot, so 4.4 a second is exact', () => {
  const store = world({ researched: [SPEED] });
  const ticks = shotCooldownTicks(store.getState());   // 4.545...
  let shots = 0;
  for (let t = 0; t < 20 * 10; t++) {                   // 10 seconds, firing whenever ready
    if (store.getState().player.shotCooldown <= 0) {
      store.dispatch(startShotCooldown(ticks));
      shots += 1;
    }
    if (store.getState().player.shotCooldown > 0) store.dispatch(tickShotCooldown());
  }
  expect(shots).toBe(44);
});

test('Fight Back hits for the improved damage', () => {
  const store = world({ researched: [DAMAGE] });
  store.dispatch(addSwarm({ enemy: 'Small Biter', biters: [15], loc: 'site:1', where: 'Site #1' }));
  store.dispatch(fightBack(1));
  expect(store.getState().swarms.list[0].enemies[0].hp).toBeCloseTo(9.5);
});

test('the Research bonuses box: hidden until something is improved, then base -> now per improved stat', () => {
  const none = world({ turret: true });
  const { unmount } = render(<Provider store={none}><ResearchBonuses /></Provider>);
  expect(screen.queryByRole('region', { name: 'Research bonuses' })).not.toBeInTheDocument();
  unmount();

  const both = world({ researched: [DAMAGE, SPEED], turret: true });
  render(<Provider store={both}><ResearchBonuses /></Provider>);
  const box = screen.getByRole('region', { name: 'Research bonuses' });
  const lines = within(box).getAllByRole('listitem').map(li => li.textContent);
  expect(lines).toEqual([
    'Firearm Magazine damage 5 → 5.5 (+10%)',
    'Pistol fire rate 4 /s → 4.4 /s (+10%)',
    'Gun Turret damage (Firearm Magazine) 5 → 6.05 (+21%)',
    'Gun Turret fire rate 10 /s → 11 /s (+10%)',
  ]);
});
