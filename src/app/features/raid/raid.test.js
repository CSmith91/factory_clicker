// The raid (stage 11.9b, D51): a watched autobattle against a site's nests.
import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { serialize } from '../../persistence';
import { addSiteRow } from '../sites/sitesSlice';
import { shootTrees } from '../sites/sitesThunks';
import { fightBack } from '../swarms/swarms';
import { addSwarm } from '../swarms/swarmsSlice';
import { setRaid } from './raidSlice';
import { startRaid, advanceRaid, afterResistance, raidBlocker } from './raid';
import { nestAt } from '../nests/nests';
import { INGREDIENT_DEFS } from '../../../data/items';
import { NEST_DEFS } from '../../../data/enemies';
import RaidPanel from '../../../Components/RaidPanel';

const world = ({ armed = true, magazines = 5, armour = null, health = 250 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const store = makeStore({
    ...initial,
    player: {
      ...initial.player, health, armour: armour,
      weapon: armed ? 'Pistol' : null,
      ammo: magazines ? { item: 'Firearm Magazine', count: magazines, rounds: 10 } : initial.player.ammo,
    },
  });
  while (store.getState().sites.list.length < 9) store.dispatch(addSiteRow(3));
  return store;
};
const raid = (store) => store.getState().raid.active;
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);
const fight = (store, { nests = [{ hp: 350, cooldown: 999 }], biters = [] } = {}) =>
  store.dispatch(setRaid({ siteId: 7, where: 'Site #7', nestCount: nests.length, nests, biters }));

test("Factorio's resistance formula", () => {
  const armour = INGREDIENT_DEFS['Light Armour'].resistances.physical;
  expect(afterResistance(7, armour)).toBeCloseTo(3.2);                                   // a small biter's bite
  expect(afterResistance(5, NEST_DEFS['Biter Nest'].resistances.physical)).toBeCloseTo(2.55);   // a round on a nest
  expect(afterResistance(5, undefined)).toBe(5);
  expect(afterResistance(2, { flat: 3, percent: 0 })).toBeCloseTo(1 / 3);              // flat above the hit
});

test('a raid needs a Pistol and ammo; it starts with 7 full-health biters per nest', () => {
  const unarmed = world({ armed: false });
  unarmed.dispatch(startRaid(7));
  expect(raid(unarmed)).toBeNull();
  expect(alerts(unarmed)).toContain('Equip a Pistol to raid.');
  const store = world();
  store.dispatch(startRaid(7));
  expect(raid(store)).toMatchObject({ siteId: 7, where: 'Site #7', nestCount: 1, nests: [{ hp: 350, cooldown: 120 }] });
  expect(raid(store).biters).toEqual(Array(7).fill(15));
});

test('one raid at a time, and the gun is busy: no Shoot Trees or Fight Back meanwhile', () => {
  const store = world();
  store.dispatch(startRaid(7));
  expect(raidBlocker(store.getState())).toBe('A raid is already under way.');
  store.dispatch(shootTrees(4));
  store.dispatch(addSwarm({ enemy: 'Small Biter', biters: [15], loc: 'site:1', where: 'Site #1' }));
  store.dispatch(fightBack(1));
  expect(alerts(store).filter(t => t === 'Your gun is busy with the raid.')).toHaveLength(2);
});

test('the gun shoots the weakest biter first, spending a round and the cooldown', () => {
  const store = world();
  fight(store, { biters: [15, 4] });
  store.dispatch(advanceRaid());
  expect(raid(store).biters).toHaveLength(1);
  expect(store.getState().player).toMatchObject({ shotCooldown: 5, ammo: { rounds: 9 } });
});

test('with no biters alive it shoots the weakest nest, through its resistance', () => {
  const store = world();
  fight(store, { nests: [{ hp: 100, cooldown: 999 }, { hp: 50, cooldown: 999 }] });
  store.dispatch(advanceRaid());
  expect(raid(store).nests[1].hp).toBeCloseTo(50 + 1.2 / 20 - 2.55);
  expect(raid(store).nests[0].hp).toBeCloseTo(100 + 1.2 / 20);
});

test('biters bite the player, less with Light Armour', () => {
  const bare = world({ magazines: 0 });
  fight(bare, { biters: Array(10).fill(15) });
  bare.dispatch(advanceRaid());
  expect(bare.getState().player.health).toBeCloseTo(250 - 10 * 7 * 1.71 / 20);
  const armoured = world({ magazines: 0, armour: 'Light Armour' });
  fight(armoured, { biters: Array(10).fill(15) });
  armoured.dispatch(advanceRaid());
  expect(armoured.getState().player.health).toBeCloseTo(250 - 10 * 3.2 * 1.71 / 20);
});

test('nests spawn on their timer, up to 7 alive per living nest', () => {
  const store = world({ magazines: 0 });
  fight(store, { nests: [{ hp: 350, cooldown: 1 }] });
  store.dispatch(advanceRaid());
  expect(raid(store).biters).toEqual([15]);
  expect(raid(store).nests[0].cooldown).toBe(120);                  // 6 s at evolution 0
  const full = world({ magazines: 0 });
  fight(full, { nests: [{ hp: 350, cooldown: 1 }], biters: Array(7).fill(15) });
  full.dispatch(advanceRaid());
  expect(raid(full).biters).toHaveLength(7);
  expect(raid(full).nests[0].cooldown).toBe(0);                     // waits for room
});

test('victory: all nests and biters dead; the site opens and evolution rises', () => {
  const store = world();
  fight(store, { nests: [{ hp: 1, cooldown: 999 }] });
  store.dispatch(advanceRaid());
  expect(raid(store)).toBeNull();
  expect(nestAt(store.getState(), 7)).toBeNull();
  expect(store.getState().sites.list.find(s => s.id === 7)).toMatchObject({ status: 'blocked', nestCleared: true });
  expect(store.getState().pollution.evolution).toBeCloseTo(0.002);
  expect(alerts(store)).toContain('You destroyed the nests at Site #7. Its trees can be cleared now.');
});

test('a dead nest is not victory while its biters live', () => {
  const store = world();
  fight(store, { nests: [], biters: [15] });
  store.dispatch(advanceRaid());
  expect(raid(store).biters).toHaveLength(1);
});

test('at 0 health the raid is lost; the player respawns at full health (the kit loss: recovery.test.js)', () => {
  const store = world({ magazines: 0, health: 1 });
  fight(store, { biters: Array(7).fill(15) });
  store.dispatch(advanceRaid());
  expect(raid(store)).toBeNull();
  expect(store.getState().player.health).toBe(250);
  expect(nestAt(store.getState(), 7)).not.toBeNull();
  expect(alerts(store)).toContain('You died raiding Site #7. The nests are still there. You lost your Pistol. Your hands are slowed for 30 s.');
});

test('the raid is saved', () => {
  const store = world();
  store.dispatch(startRaid(7));
  expect(serialize(store.getState()).raid.active.biters).toHaveLength(7);
});

test('the panel shows the fight', () => {
  const store = world();
  store.dispatch(startRaid(7));
  render(<Provider store={store}><RaidPanel /></Provider>);
  expect(screen.getByText('Raid on Site #7')).toBeInTheDocument();
  expect(screen.getByText('1 of 1 Biter Nest')).toBeInTheDocument();
  expect(screen.getByText('7 Small Biters')).toBeInTheDocument();
  expect(screen.getByText('Health 250 / 250')).toBeInTheDocument();
});
