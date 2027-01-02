// The raid (stage 11.9b, D51; rebuilt D57 step 4): a watched autobattle against a site's guard.
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { serialize, migrations, SAVE_VERSION } from '../../persistence';
import { addSiteRow, setGuard } from '../sites/sitesSlice';
import { shootTrees } from '../sites/sitesThunks';
import { fightBack } from '../swarms/swarms';
import { addSwarm } from '../swarms/swarmsSlice';
import { setRaid, raisePriority } from './raidSlice';
import { startRaid, advanceRaid, afterResistance, raidBlocker, retreatRaid, targetGroup } from './raid';
import { nestAt } from '../nests/nests';
import { isRecovering } from '../player/recovery';
import { INGREDIENT_DEFS } from '../../../data/items';
import { NEST_DEFS, RAID_PRIORITY } from '../../../data/enemies';
import RaidPanel from '../../../Components/RaidPanel';

const world = ({ armed = true, magazines = 5, armour = null, health = 250, weapon = 'Pistol', ammo = 'Firearm Magazine', evolution = 0 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const store = makeStore({
    ...initial,
    pollution: { ...initial.pollution, evolution },
    player: {
      ...initial.player, health, armour: armour,
      weapon: armed ? weapon : null,
      ammo: magazines ? { item: ammo, count: magazines, rounds: 10 } : initial.player.ammo,
    },
  });
  while (store.getState().sites.list.length < 9) store.dispatch(addSiteRow(3));
  return store;
};
const raid = (store) => store.getState().raid.active;
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);
const nest = (hp = 350, cooldown = 999, type = 'Biter Nest') => ({ type, hp, cooldown });
const biter = (hp = 15, type = 'Small Biter') => ({ type, hp });
const worm = (hp = 200, type = 'Small Worm') => ({ type, hp });
const fight = (store, { nests = [nest()], units = [], worms = [] } = {}) =>
  store.dispatch(setRaid({ siteId: 7, where: 'Site #7', nestCount: nests.length, wormCount: worms.length, nests, units, worms }));
const hps = (list) => list.map(x => x.hp);

test("Factorio's resistance formula", () => {
  const armour = INGREDIENT_DEFS['Light Armour'].resistances.physical;
  expect(afterResistance(7, armour)).toBeCloseTo(3.2);                                   // a small biter's bite
  expect(afterResistance(5, NEST_DEFS['Biter Nest'].resistances.physical)).toBeCloseTo(2.55);   // a round on a nest
  expect(afterResistance(5, undefined)).toBe(5);
  expect(afterResistance(2, { flat: 3, percent: 0 })).toBeCloseTo(1 / 3);              // flat above the hit
});

test('a raid needs a gun and ammo; it starts from the guard, 7 units per nest from its own table', () => {
  const unarmed = world({ armed: false });
  unarmed.dispatch(startRaid(7));
  expect(raid(unarmed)).toBeNull();
  expect(alerts(unarmed)).toContain('Equip a Pistol to raid.');
  const store = world();
  store.dispatch(setGuard({ siteId: 9, guard: { nests: ['Spitter Nest'], worms: ['Small Worm'] } }));
  store.dispatch(startRaid(9));
  expect(raid(store)).toMatchObject({
    siteId: 9, where: 'Site #9', nestCount: 1, wormCount: 1,
    nests: [{ type: 'Spitter Nest', hp: 350, cooldown: 120 }],
    worms: [{ type: 'Small Worm', hp: 200 }],
  });
  expect(raid(store).units).toEqual(Array(7).fill(biter()));   // evolution 0: a spitter nest makes small biters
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

describe('the target order (D57)', () => {
  test('biters, then worms, then nests by default', () => {
    expect(RAID_PRIORITY).toEqual(['units', 'worms', 'nests']);
    expect(world().getState().raid.priority).toEqual(RAID_PRIORITY);
    expect(targetGroup({ units: [biter()], worms: [worm()], nests: [nest()] }, RAID_PRIORITY)).toBe('units');
    expect(targetGroup({ units: [], worms: [worm()], nests: [nest()] }, RAID_PRIORITY)).toBe('worms');
    expect(targetGroup({ units: [], worms: [], nests: [] }, RAID_PRIORITY)).toBe(null);
  });

  test('the gun shoots the weakest of the first living group, spending a round and the cooldown', () => {
    const store = world();
    fight(store, { units: [biter(15), biter(4)], worms: [worm(1)] });
    store.dispatch(advanceRaid());
    expect(raid(store).units).toHaveLength(1);
    expect(raid(store).worms).toHaveLength(1);                         // biters come first
    expect(store.getState().player).toMatchObject({ shotCooldown: 5, ammo: { rounds: 9 } });
  });

  test('moving a group up changes what is shot, and the order is kept between raids', () => {
    const store = world();
    store.dispatch(raisePriority('nests'));                            // units, nests, worms
    store.dispatch(raisePriority('nests'));                            // nests, units, worms
    expect(store.getState().raid.priority).toEqual(['nests', 'units', 'worms']);
    store.dispatch(raisePriority('nests'));                            // already first: no change
    expect(store.getState().raid.priority).toEqual(['nests', 'units', 'worms']);
    fight(store, { nests: [nest(100), nest(50)], units: [biter()] });
    store.dispatch(advanceRaid());
    expect(raid(store).nests[1].hp).toBeCloseTo(50 + 1.2 / 20 - 2.55);   // through the nest's resistance
    expect(raid(store).nests[0].hp).toBeCloseTo(100 + 1.2 / 20);
    expect(serialize(store.getState()).raid.priority).toEqual(['nests', 'units', 'worms']);
  });

  test("a shotgun's pellets spread within the group it shoots, not beyond it", () => {
    const store = world({ weapon: 'Shotgun', ammo: 'Shotgun Shells' });
    fight(store, { units: [biter(15), biter(15), biter(15)], worms: [worm(200)] });
    store.dispatch(advanceRaid());
    expect(raid(store).units).toHaveLength(0);                         // 12 pellets of 5 on 3 biters
    expect(hps(raid(store).worms)).toEqual([200]);                     // untouched (it heals nothing at full)
  });
});

test('worms hurt from the first tick, through armour', () => {
  const bare = world({ magazines: 0 });
  fight(bare, { nests: [], worms: [worm()] });
  bare.dispatch(advanceRaid());
  expect(bare.getState().player.health).toBeCloseTo(250 - 36 * 0.65 / 20);
  const armoured = world({ magazines: 0, armour: 'Light Armour' });
  fight(armoured, { nests: [], worms: [worm()] });
  armoured.dispatch(advanceRaid());
  expect(armoured.getState().player.health).toBeCloseTo(250 - 36 * 0.8 * 0.65 / 20);   // acid 20%
});

test('biters bite the player, less with Light Armour', () => {
  const bare = world({ magazines: 0 });
  fight(bare, { units: Array(10).fill(biter()) });
  bare.dispatch(advanceRaid());
  expect(bare.getState().player.health).toBeCloseTo(250 - 10 * 7 * 1.71 / 20);
  const armoured = world({ magazines: 0, armour: 'Light Armour' });
  fight(armoured, { units: Array(10).fill(biter()) });
  armoured.dispatch(advanceRaid());
  expect(armoured.getState().player.health).toBeCloseTo(250 - 10 * 3.2 * 1.71 / 20);
});

describe('spawning', () => {
  afterEach(() => jest.restoreAllMocks());

  test('nests spawn on their timer, up to 7 alive per living nest', () => {
    const store = world({ magazines: 0 });
    fight(store, { nests: [nest(350, 1)] });
    store.dispatch(advanceRaid());
    expect(raid(store).units).toEqual([biter()]);
    expect(raid(store).nests[0].cooldown).toBe(120);                  // 6 s at evolution 0
    const full = world({ magazines: 0 });
    fight(full, { nests: [nest(350, 1)], units: Array(7).fill(biter()) });
    full.dispatch(advanceRaid());
    expect(raid(full).units).toHaveLength(7);
    expect(raid(full).nests[0].cooldown).toBe(0);                     // waits for room
  });

  test('each nest spawns from its own table', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.99);                  // the last type each table offers
    const store = world({ magazines: 0, evolution: 0.3 });
    fight(store, { nests: [nest(350, 1, 'Biter Nest'), nest(350, 1, 'Spitter Nest')] });
    store.dispatch(advanceRaid());
    expect(raid(store).units.map(u => u.type)).toEqual(['Medium Biter', 'Small Spitter']);
  });
});

describe('the outcome', () => {
  test('victory: every nest, unit and worm dead; the site opens and evolution rises per nest only', () => {
    const store = world();
    fight(store, { nests: [nest(1)] });
    store.dispatch(advanceRaid());
    expect(raid(store)).toBeNull();
    expect(nestAt(store.getState(), 7)).toBeNull();
    expect(store.getState().sites.list.find(s => s.id === 7)).toMatchObject({ status: 'blocked', nestCleared: true });
    expect(store.getState().pollution.evolution).toBeCloseTo(0.002);
    expect(alerts(store)).toContain('You destroyed the nests at Site #7. Its trees can be cleared now.');
  });

  test('worms must die too, and killing one adds no evolution', () => {
    const store = world();
    fight(store, { nests: [], worms: [worm(1), worm(200)] });
    store.dispatch(advanceRaid());
    expect(raid(store).worms).toHaveLength(1);                         // one left: no victory
    expect(store.getState().pollution.evolution).toBe(0);
    const last = world();                                              // a fresh gun, off its cooldown
    fight(last, { nests: [], worms: [worm(1)] });
    last.dispatch(advanceRaid());
    expect(raid(last)).toBeNull();
    expect(alerts(last)).toContain('You destroyed the nests and worms at Site #7. Its trees can be cleared now.');
  });

  test('a dead nest is not victory while its units live', () => {
    const store = world({ magazines: 0 });
    fight(store, { nests: [], units: [biter()] });
    store.dispatch(advanceRaid());
    expect(raid(store).units).toHaveLength(1);
  });

  test('at 0 health the raid is lost; the player respawns at full health (the kit loss: recovery.test.js)', () => {
    const store = world({ magazines: 0, health: 1 });
    fight(store, { units: Array(7).fill(biter()) });
    store.dispatch(advanceRaid());
    expect(raid(store)).toBeNull();
    expect(store.getState().player.health).toBe(250);
    expect(nestAt(store.getState(), 7)).not.toBeNull();
    expect(alerts(store)).toContain('You died raiding Site #7. The nests are still there. You lost your Pistol. Your hands are slowed for 30 s.');
  });

  test('retreat: the kit and health are kept, the raid is gone, the hands are slowed', () => {
    const store = world({ health: 120 });
    fight(store, { nests: [nest(10)], worms: [worm(5)] });
    store.dispatch(retreatRaid());
    expect(raid(store)).toBeNull();
    expect(store.getState().player).toMatchObject({ health: 120, weapon: 'Pistol', ammo: { item: 'Firearm Magazine', count: 5 } });
    expect(isRecovering(store.getState())).toBe(true);
    expect(nestAt(store.getState(), 7)).toMatchObject({ nests: 1, health: 350 });   // back to full next time
    expect(alerts(store)).toContain('You pulled back from Site #7. The nests and worms recover. Your hands are slowed for 30 s.');
  });
});

test('the raid is saved; save v8 converts a raid under way in an older save', () => {
  const store = world();
  store.dispatch(startRaid(7));
  expect(serialize(store.getState()).raid.active.units).toHaveLength(7);
  expect(SAVE_VERSION).toBe(8);
  const v7 = {
    sites: { list: [{ id: 9, status: 'blocked', guard: { nests: ['Spitter Nest'], worms: ['Small Worm'] } }] },
    raid: { active: { siteId: 9, where: 'Site #9', nestCount: 1, nests: [{ hp: 300, cooldown: 40 }], biters: [15, 9] } },
  };
  expect(migrations[8](v7).raid.active).toEqual({
    siteId: 9, where: 'Site #9', nestCount: 1, wormCount: 1,
    nests: [{ type: 'Spitter Nest', hp: 300, cooldown: 40 }],
    units: [biter(15), biter(9)],
    worms: [worm(200)],
  });
  expect(migrations[8]({ raid: { active: null } })).toEqual({ raid: { active: null } });
});

test('the panel shows the fight in the gun\'s order, with the target order and Retreat', () => {
  const store = world();
  store.dispatch(setGuard({ siteId: 9, guard: { nests: ['Biter Nest'], worms: ['Small Worm'] } }));
  store.dispatch(startRaid(9));
  render(<Provider store={store}><RaidPanel /></Provider>);
  expect(screen.getByText('Raid on Site #9')).toBeInTheDocument();
  expect(screen.getByText('1 of 1 nest')).toBeInTheDocument();
  expect(screen.getByText('1 of 1 worm')).toBeInTheDocument();
  expect(screen.getByText('7 small biters')).toBeInTheDocument();
  expect(screen.getByText('Health 250 / 250')).toBeInTheDocument();
  const order = screen.getByRole('list', { name: 'Raid target order' });
  expect(within(order).getAllByRole('listitem').map(li => li.textContent)).toEqual(['1. Biters', '2. WormsUp', '3. NestsUp']);
  fireEvent.click(screen.getByRole('button', { name: 'Shoot worms earlier' }));
  expect(store.getState().raid.priority).toEqual(['worms', 'units', 'nests']);
  fireEvent.click(screen.getByRole('button', { name: 'Retreat' }));
  expect(raid(store)).toBeNull();
});
