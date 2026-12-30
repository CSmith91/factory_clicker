// The combat lesson (2026-12-30): the beginner's guide comes back for the first attack and
// walks the player through equipping the Pistol, loading ammo and fighting back.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore } from '../../store';
import { serialize } from '../../persistence';
import { changeInventory } from '../../inventory';
import { unlockItem } from '../research/researchSlice';
import { addSwarm, removeSwarm, setPanelOpen } from '../swarms/swarmsSlice';
import { equip, loadAmmo } from '../player/playerThunks';
import { guideStep } from './guideSteps';
import { hideGuide } from './guideSlice';
import { GuideCard } from '../../../Components/Guide';

const MAG = 'Firearm Magazine';
const attack = (store) => store.dispatch(addSwarm({ enemy: 'Small Biter', biters: [15, 15], loc: 'site:1', where: 'Site #1' }));
// Past the beginner's guide (Gears done), owning a Pistol
const armedStore = () => {
  const store = makeStore();
  store.dispatch(unlockItem('craft1'));
  changeInventory(store.dispatch, 'Pistol', 1);
  return store;
};
const step = (store) => guideStep(store.getState());

test('no lesson without an attack', () => {
  expect(step(armedStore())).toBeNull();
});

test('the first attack: equip the Pistol, craft and load ammo, open the panel, fight back', () => {
  const store = armedStore();
  attack(store);
  expect(step(store)).toMatchObject({ id: 'equip-weapon', combat: true, goal: null, targets: ['kit:equip:Pistol'] });
  expect(step(store).text).toContain('Biters are attacking Site #1!');

  store.dispatch(equip('Pistol'));
  expect(step(store)).toMatchObject({ id: 'craft-ammo', targets: [`craft:${MAG}`] });
  expect(step(store).text).toContain('(4 Iron Plate)');   // the cost comes from items.js

  changeInventory(store.dispatch, MAG, 2);
  expect(step(store)).toMatchObject({ id: 'load-ammo', targets: [`kit:load:${MAG}`] });
  expect(step(store).text).toContain('Each magazine holds 10 rounds.');

  store.dispatch(loadAmmo(MAG));
  expect(step(store)).toMatchObject({ id: 'fight-back', targets: ['swarm:fight:1'] });   // the panel opened with the wave

  store.dispatch(setPanelOpen(false));
  expect(step(store)).toMatchObject({ id: 'open-swarms', targets: ['swarm:open'] });
});

test('it ends for good once the first swarm is gone, and that is saved', () => {
  const store = armedStore();
  attack(store);
  store.dispatch(removeSwarm(1));
  expect(store.getState().guide.combatDone).toBe(true);
  attack(store);
  expect(step(store)).toBeNull();                     // the second attack has no lesson
  expect(serialize(store.getState()).guide.combatDone).toBe(true);
});

test('it shows even if the beginner\'s guide was hidden; its own Hide ends it', () => {
  const store = armedStore();
  store.dispatch(hideGuide());
  attack(store);
  render(<Provider store={store}><GuideCard /></Provider>);
  expect(screen.getByText('Under attack')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Equip your Pistol');
  fireEvent.click(screen.getByRole('button', { name: 'Hide guide' }));
  expect(store.getState().guide.combatDone).toBe(true);
  expect(screen.queryByText('Under attack')).not.toBeInTheDocument();
});
