// The player's kit (stage 11.5+, D47): the craft cap of 1, equipping, the ammo slot,
// health shown only below full, and saving.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../../store';
import App from '../../../App';
import { changeInventory } from '../../inventory';
import { serialize, mergeSaved } from '../../persistence';
import { rootReducer } from '../../store';
import { unlock } from '../ingredients/ingredientsSlice';
import { unlockItem } from '../research/researchSlice';
import { unlockTool } from '../tools/toolsSlice';
import { queueCraft } from '../crafting/craftingThunks';
import { repeatAction } from '../../repeatAction';
import { equip, unequip, loadAmmo, unloadAmmo, unloadable } from './playerThunks';
import { getStorageLimit } from '../../selectors';
import { INGREDIENT_DEFS } from '../../../data/items';
import { PLAYER_MAX_HEALTH, AMMO_SLOT_SIZE } from '../../../data/player';
import { UI_PREFS_KEY } from '../../../hooks/useUiPref';

const give = (store, items) => {
  for (const [name, n] of Object.entries(items)) changeInventory(store.dispatch, name, n);
};
const alerts = (store) => store.getState().notifications.messages.map(m => m.text);
const ing = (store, name) => store.getState().ingredients[name];
const player = (store) => store.getState().player;

// Hardcore Metal Work researched: the five items unlocked, the Hammer to craft with.
const kitStore = () => {
  const store = makeStore();
  store.dispatch(unlockItem('metalwork1'));
  store.dispatch(unlockTool({ toolName: 'Hammer' }));
  ['Firearm Magazine', 'Pistol', 'Light Armour', 'Iron Plate', 'Copper Plate'].forEach(n => store.dispatch(unlock({ itemName: n })));
  return store;
};

describe('the data (D47, D25 proposals)', () => {
  test('Pistol and Light Armour are equipment, at most 1 each; magazines hold 10 rounds', () => {
    expect(INGREDIENT_DEFS.Pistol).toMatchObject({ isEquipment: true, slot: 'weapon', max: 1, fireRate: 4 });
    expect(INGREDIENT_DEFS['Light Armour']).toMatchObject({ isEquipment: true, slot: 'armour', max: 1 });
    expect(INGREDIENT_DEFS['Firearm Magazine']).toMatchObject({ slot: 'ammo', magazineSize: 10 });
    expect(PLAYER_MAX_HEALTH).toBe(250);
    expect(AMMO_SLOT_SIZE).toBe(50);
    const store = makeStore();
    expect(getStorageLimit(store.getState().storage, 'Pistol')).toBe(1);
    expect(getStorageLimit(store.getState().storage, 'Light Armour')).toBe(1);
  });
});

describe('the craft cap of 1, counting the queue and what you wear', () => {
  test('a second Pistol cannot be queued while the first is still crafting', () => {
    const store = kitStore();
    give(store, { 'Iron Plate': 20, 'Copper Plate': 20 });
    expect(store.dispatch(queueCraft('Pistol'))).toBe(true);
    expect(store.dispatch(queueCraft('Pistol'))).toBe(false);
    expect(alerts(store).at(-1)).toBe('Storage is full. You cannot craft Pistol.');
  });

  test('an equipped Light Armour still counts: no second one', () => {
    const store = kitStore();
    give(store, { 'Light Armour': 1, 'Iron Plate': 80 });
    store.dispatch(equip('Light Armour'));
    expect(ing(store, 'Light Armour')).toMatchObject({ count: 1, idleCount: 0 });
    expect(store.dispatch(queueCraft('Light Armour'))).toBe(false);
  });
});

describe('equip and unequip move the idle pool', () => {
  test('equip takes it from idle into the slot; unequip puts it back', () => {
    const store = kitStore();
    give(store, { Pistol: 1 });
    expect(ing(store, 'Pistol').idleCount).toBe(1);
    store.dispatch(equip('Pistol'));
    expect(player(store).weapon).toBe('Pistol');
    expect(ing(store, 'Pistol')).toMatchObject({ count: 1, idleCount: 0 });
    store.dispatch(unequip('Pistol'));
    expect(player(store).weapon).toBe(null);
    expect(ing(store, 'Pistol')).toMatchObject({ count: 1, idleCount: 1 });
  });

  test('nothing to equip: an alert, and nothing changes', () => {
    const store = kitStore();
    store.dispatch(equip('Pistol'));
    expect(alerts(store)).toEqual(['No idle Pistol']);
    expect(player(store).weapon).toBe(null);
  });
});

describe('the ammo slot: one type, up to 50, whole magazines out', () => {
  test('loading moves magazines out of the inventory; the first starts with 10 rounds', () => {
    const store = kitStore();
    give(store, { 'Firearm Magazine': 3 });
    store.dispatch(loadAmmo('Firearm Magazine'));
    expect(player(store).ammo).toEqual({ item: 'Firearm Magazine', count: 1, rounds: 10 });
    expect(ing(store, 'Firearm Magazine').count).toBe(2);
  });

  test('+5 loads what you have, and the slot stops at 50', () => {
    const store = kitStore();
    give(store, { 'Firearm Magazine': 60 });
    for (let i = 0; i < 9; i++) store.dispatch(repeatAction(() => loadAmmo('Firearm Magazine'), 5));
    expect(player(store).ammo.count).toBe(45);
    expect(store.dispatch(repeatAction(() => loadAmmo('Firearm Magazine'), 10))).toBe(5);
    expect(player(store).ammo.count).toBe(AMMO_SLOT_SIZE);
    expect(store.dispatch(repeatAction(() => loadAmmo('Firearm Magazine'), 5))).toBe(0);
    expect(alerts(store).at(-1)).toBe('Cannot add more Firearm Magazine, limit reached.');
    expect(ing(store, 'Firearm Magazine').count).toBe(10);
  });

  test('unloading returns whole magazines and keeps a part-fired one in the slot', () => {
    const store = kitStore();
    give(store, { 'Firearm Magazine': 3 });
    store.dispatch(repeatAction(() => loadAmmo('Firearm Magazine'), 3));
    expect(unloadable({ item: 'Firearm Magazine', count: 3, rounds: 10 })).toBe(3);
    expect(unloadable({ item: 'Firearm Magazine', count: 3, rounds: 4 })).toBe(2);   // the open one stays
    store.dispatch(repeatAction(() => unloadAmmo('Firearm Magazine'), 5));
    expect(player(store).ammo).toEqual({ item: null, count: 0, rounds: 0 });   // an empty slot forgets its type
    expect(ing(store, 'Firearm Magazine').count).toBe(3);
  });
});

describe('saving (the player slice is saved)', () => {
  test('the kit survives a save and load; an old save gets the defaults', () => {
    const store = kitStore();
    give(store, { Pistol: 1, 'Firearm Magazine': 2 });
    store.dispatch(equip('Pistol'));
    store.dispatch(loadAmmo('Firearm Magazine'));
    const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
    const loaded = makeStore(mergeSaved(rootReducer(undefined, { type: '@@init' }), saved));
    expect(player(loaded)).toEqual(player(store));

    const { player: _omit, ...oldSave } = saved;
    const old = makeStore(mergeSaved(rootReducer(undefined, { type: '@@init' }), oldSave));
    expect(player(old)).toEqual({ health: 250, armour: null, weapon: null, ammo: { item: null, count: 0, rounds: 0 }, spareRounds: {}, shotCooldown: 0, repairHealth: 0, lastHitTick: null, recoveringTicks: 0 });
  });
});

describe('Weapons, Tools & Repairs on screen', () => {
  beforeAll(() => { window.HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.removeItem(UI_PREFS_KEY);
  });
  afterEach(() => jest.useRealTimers());

  test('the kit tile appears with Hardcore Metal Work; equip and load from it; health hidden at full', () => {
    const plain = makeStore();
    const { unmount } = render(<Provider store={plain}><App /></Provider>);
    expect(screen.getByText('Weapons, Tools & Repairs')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Equip Pistol' })).not.toBeInTheDocument();
    unmount();

    const store = kitStore();
    give(store, { Pistol: 1, 'Light Armour': 1, 'Firearm Magazine': 2 });
    render(<Provider store={store}><App /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Equip Pistol' }));
    fireEvent.click(screen.getByRole('button', { name: 'Equip Light Armour' }));
    fireEvent.click(screen.getByRole('button', { name: 'Load Firearm Magazine' }));
    expect(player(store)).toMatchObject({ weapon: 'Pistol', armour: 'Light Armour', ammo: { count: 1, rounds: 10 } });
    expect(screen.getByRole('meter', { name: /Rounds left/ })).toHaveAttribute('aria-valuenow', '10');
    expect(screen.queryByText(/Health:/)).not.toBeInTheDocument();
    // no bulk buttons on equipment (the cap is 1), even once Bulk Handling is researched
    expect(screen.queryByRole('button', { name: /Equip Pistol \(/ })).not.toBeInTheDocument();
  });

  test('health shows once it is below full', () => {
    const initial = rootReducer(undefined, { type: '@@init' });
    const store = makeStore({ ...initial, player: { ...initial.player, health: 200 } });
    store.dispatch(unlockItem('metalwork1'));
    render(<Provider store={store}><App /></Provider>);
    expect(screen.getByText('Health: 200 / 250')).toBeInTheDocument();
  });
});
