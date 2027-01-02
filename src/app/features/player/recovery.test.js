// Dying and healing (stage 11.9c, D51): the kit is lost, the hands work at a quarter speed for
// 30 game seconds, and health regenerates 9/s once 10 s have passed since the last hit.
import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { addSiteRow, startClearing } from '../sites/sitesSlice';
import { advanceTreeClearing } from '../sites/sitesThunks';
import { startMiningAction } from '../patches/patchesSlice';
import { enqueueJob } from '../queue/craftQueueSlice';
import { advanceCrafting } from '../crafting/craftingThunks';
import { simulateTick } from '../../engine/simulateTick';
import { gameTick } from '../game/gameSlice';
import { setRaid } from '../raid/raidSlice';
import { advanceRaid, raidBlocker } from '../raid/raid';
import { setHealth, markHit, setRecovering } from './playerSlice';
import { advancePlayer, handSpeed } from './recovery';
import { RecoveringBadge } from '../../../Components/RaidPanel';

const world = ({ health = 250 } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const store = makeStore({
    ...initial,
    player: { ...initial.player, health, weapon: 'Pistol', armour: 'Light Armour', ammo: { item: 'Firearm Magazine', count: 3, rounds: 10 } },
    ingredients: {
      ...initial.ingredients,
      Pistol: { ...initial.ingredients.Pistol, count: 1, idleCount: 0 },
      'Light Armour': { ...initial.ingredients['Light Armour'], count: 1, idleCount: 0 },
      'Firearm Magazine': { ...initial.ingredients['Firearm Magazine'], count: 4 },
    },
  });
  while (store.getState().sites.list.length < 9) store.dispatch(addSiteRow(3));
  return store;
};
const player = (store) => store.getState().player;

test('dying loses the kit slots (not the main inventory), respawns at full health, and slows the hands for 30 s', () => {
  const store = world({ health: 1 });
  store.dispatch(setRaid({ siteId: 7, where: 'Site #7', nestCount: 1, wormCount: 0, nests: [{ type: 'Biter Nest', hp: 350, cooldown: 999 }], units: Array(7).fill({ type: 'Small Biter', hp: 15 }), worms: [] }));
  store.dispatch(advanceRaid());
  expect(store.getState().raid.active).toBeNull();
  expect(player(store)).toMatchObject({ health: 250, weapon: null, armour: null, ammo: { item: null, count: 0 }, recoveringTicks: 600 });
  const ing = store.getState().ingredients;
  expect([ing.Pistol.count, ing['Light Armour'].count, ing['Firearm Magazine'].count]).toEqual([0, 0, 4]);
  expect(store.getState().notifications.messages.map(m => m.text)).toContain(
    'You died raiding Site #7. The nests are still there. You lost your Pistol, your Light Armour, 3 Firearm Magazines. Your hands are slowed for 30 s.');
});

test('no raid while recovering', () => {
  const store = world();
  store.dispatch(setRecovering(600));
  expect(raidBlocker(store.getState())).toBe("You're still recovering (30 s).");
  for (let i = 0; i < 600; i++) store.dispatch(advancePlayer());
  expect(raidBlocker(store.getState())).toBeNull();
});

test('while recovering, hand mining, tree clearing and hand crafting go at a quarter speed', () => {
  const store = world();
  store.dispatch(setRecovering(600));
  expect(handSpeed(store.getState())).toBe(0.25);
  store.dispatch(startMiningAction({ itemName: 'Stone', ticksNeeded: 100 }));
  store.dispatch(simulateTick());
  expect(store.getState().patches.mining.Stone.ticksDone).toBe(0.25);
  store.dispatch(startClearing({ siteId: 4, ticksNeeded: 100 }));
  store.dispatch(advanceTreeClearing());
  expect(store.getState().sites.clearing.ticksDone).toBe(0.25);
  store.dispatch(enqueueJob({ product: 'Gear', units: 1, steps: [{ item: 'Gear', crafts: 1 }], consumed: {}, surplus: {} }));
  for (let i = 0; i < 4; i++) store.dispatch(advanceCrafting());
  expect(store.getState().craftQueue.jobs[0].ticksDone).toBe(1);
});

test('health regenerates 9/s, but only 10 s after the last hit', () => {
  const store = world();
  store.dispatch(setHealth(100));
  store.dispatch(markHit(0));
  for (let i = 0; i < 199; i++) { store.dispatch(gameTick()); store.dispatch(advancePlayer()); }
  expect(player(store).health).toBe(100);                    // still within 10 s
  store.dispatch(gameTick());
  store.dispatch(advancePlayer());
  expect(player(store).health).toBeCloseTo(100.45);          // 9 / 20 per tick
  for (let i = 0; i < 400; i++) store.dispatch(advancePlayer());
  expect(player(store).health).toBe(250);                    // never above full
});

test('a top-bar badge shows the recovery time', () => {
  const store = world();
  store.dispatch(setRecovering(460));
  render(<Provider store={store}><RecoveringBadge /></Provider>);
  expect(screen.getByRole('status')).toHaveTextContent('Recovering 23 s');
});
