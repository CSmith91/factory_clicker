// Hardcore Metal Work (Phase 11 stage 11.5, D46).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { changeInventory } from '../../inventory';
import { checkResearchVisibility, applyResearch } from './researchThunks';
import { unlockItem } from './researchSlice';
import { unlock } from '../ingredients/ingredientsSlice';
import { queueCraft } from '../crafting/craftingThunks';
import { simulateTicks } from '../../engine/simulateTick';
import { RESEARCH_DEFS } from '../../../data/research';
import { INGREDIENT_DEFS } from '../../../data/items';
import Inventory from '../../../Components/Inventory';

const ITEMS = ['Firearm Magazine', 'Iron Stick', 'Light Armour', 'Pistol', 'Repair Pack'];

// Sites 1..cleared cleared, the Hammer and Gears done (hand crafting open)
const world = (cleared) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => ({ ...s, status: s.id <= cleared ? 'empty' : 'blocked' }));
  const store = makeStore({ ...initial, sites: { ...initial.sites, list } });
  store.dispatch(unlockItem('hammer1'));
  store.dispatch(unlockItem('craft1'));
  return store;
};
const research = (store, key) => store.getState().unlockables[key];

test('the data: the accepted proposals (Factorio recipes, the user\'s groups)', () => {
  expect(RESEARCH_DEFS.metalwork1).toMatchObject({ cost: { 'Iron Plate': 20 }, title: 'Hardcore Metal Work', visibleWhen: [{ siteCleared: 3 }] });
  expect(Object.fromEntries(ITEMS.map(n => [n, [INGREDIENT_DEFS[n].group, INGREDIENT_DEFS[n].cost, INGREDIENT_DEFS[n].craftTime]]))).toEqual({
    'Firearm Magazine': ['m2', { 'Iron Plate': 4 }, 1],
    'Iron Stick': ['i5', { 'Iron Plate': 1 }, 0.5],
    'Light Armour': ['m4', { 'Iron Plate': 40 }, 3],
    'Pistol': ['m1', { 'Copper Plate': 5, 'Iron Plate': 5 }, 5],
    'Repair Pack': ['p1', { 'Electronic Circuit': 2, 'Gear': 2 }, 0.5],
  });
  expect(INGREDIENT_DEFS['Iron Stick'].multiplier).toBe(2);
});

test('appears only once site 3 is cleared', () => {
  const two = world(2);
  two.dispatch(checkResearchVisibility());
  expect(research(two, 'metalwork1').isVisible).toBe(false);
  const three = world(3);
  three.dispatch(checkResearchVisibility());
  expect(research(three, 'metalwork1').isVisible).toBe(true);
});

test('20 Iron Plate unlocks the five items', () => {
  const store = world(3);
  store.dispatch(checkResearchVisibility());
  changeInventory(store.dispatch, 'Iron Plate', 20);
  store.dispatch(applyResearch('metalwork1'));
  expect(research(store, 'metalwork1').unlocked).toBe(true);
  expect(store.getState().ingredients['Iron Plate'].count).toBe(0);
  expect(ITEMS.every(n => store.getState().ingredients[n].unlocked)).toBe(true);
});

test('the craft menu: Pistol, Magazine and Armour in Military, Repair Pack in Production, Iron Stick with the intermediates', () => {
  const store = world(3);
  store.dispatch(unlockItem('metalwork1'));
  ['Gear', ...ITEMS].forEach(itemName => store.dispatch(unlock({ itemName })));
  render(<Provider store={store}><Inventory /></Provider>);
  const open = (tab) => fireEvent.click(screen.getByRole('button', { name: tab }));
  open('Military');
  ['Pistol', 'Firearm Magazine', 'Light Armour'].forEach(n => expect(screen.getByRole('button', { name: `Craft ${n}` })).toBeInTheDocument());
  open('Production');
  expect(screen.getByRole('button', { name: 'Craft Repair Pack' })).toBeInTheDocument();
  open('Intermediate Products');
  expect(screen.getByRole('button', { name: 'Craft Iron Stick' })).toBeInTheDocument();
});

test('one Iron Stick craft makes 2', () => {
  const store = world(3);
  store.dispatch(unlockItem('metalwork1'));
  store.dispatch(unlock({ itemName: 'Iron Stick' }));
  changeInventory(store.dispatch, 'Iron Plate', 1);
  store.dispatch(queueCraft('Iron Stick'));
  store.dispatch(simulateTicks(20));
  expect(store.getState().ingredients['Iron Stick'].count).toBe(2);
});
