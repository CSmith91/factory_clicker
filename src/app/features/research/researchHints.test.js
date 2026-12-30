// The empty Research screen's hint, and the Expansion screen's introduction (2026-12-30).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { makeStore, rootReducer } from '../../store';
import { serialize } from '../../persistence';
import { RESEARCH_DEFS } from '../../../data/research';
import { unlockItem, setVisibility } from './researchSlice';
import { incrementIngredientCount } from '../ingredients/ingredientsSlice';
import { applyResearch } from './researchThunks';
import { researchHint } from './researchHints';
import { EXPANSION_UNLOCKED_ALERT } from '../expansion/expansionThunks';
import Research from '../../../Components/Research';
import ExpansionScreen from '../../../Components/ExpansionScreen';

// Every instant (cost) research done except `skip`; sites set to `status`.
const lateStore = ({ skip = [], status = 'empty' } = {}) => {
  const initial = rootReducer(undefined, { type: '@@test/init' });
  const list = initial.sites.list.map(s => ({ ...s, status, purpose: status === 'active' ? 'furnace' : null }));
  const store = makeStore({ ...initial, sites: { ...initial.sites, list } });
  for (const [key, def] of Object.entries(RESEARCH_DEFS)) {
    if (def.cost && !skip.includes(key)) store.dispatch(unlockItem(key));
  }
  return store;
};

test('after Advanced Research with no Lab site: build one', () => {
  const store = lateStore();
  expect(researchHint(store.getState())).toBe('Labs do research now. Set a site to Lab, place a Lab and load Red Science into it.');
  render(<Provider store={store}><Research /></Provider>);
  expect(screen.getByText('Nothing to research right now.')).toBeInTheDocument();
  expect(screen.getByLabelText('Research hint')).toHaveTextContent('Next: Labs do research now.');
});

test('...and if every site is in use, free one first', () => {
  expect(researchHint(lateStore({ status: 'active' }).getState())).toMatch(/^Labs do research now, but every site is in use\. Take the machines off one/);
});

test('before Advanced Research, lab research is not hinted; the next hidden one is (Radar: every site at work)', () => {
  const store = lateStore({ skip: ['labs', 'radar'] });   // labs hidden too, so the screen is empty
  expect(researchHint(store.getState())).toBe('Put every site to work: none left covered in trees or empty.');
});

test('no hint while there is research to do, or when nothing hidden is left', () => {
  const store = lateStore();
  store.dispatch(setVisibility({ key: 'automation1', isVisible: true }));
  render(<Provider store={store}><Research /></Provider>);
  expect(screen.queryByLabelText('Research hint')).not.toBeInTheDocument();
  const done = lateStore();
  for (const key of Object.keys(RESEARCH_DEFS)) done.dispatch(unlockItem(key));
  expect(researchHint(done.getState())).toBeNull();
});

test('researching Radar says the Expansion screen is open, and its button is outlined until first opened', () => {
  const store = lateStore({ skip: ['radar'] });
  store.dispatch(setVisibility({ key: 'radar', isVisible: true }));
  for (const [itemName, amount] of Object.entries(RESEARCH_DEFS.radar.cost)) store.dispatch(incrementIngredientCount({ itemName, amount }));
  expect(store.dispatch(applyResearch('radar'))).toBe(true);
  expect(store.getState().notifications.messages.map(m => m.text)).toContain(EXPANSION_UNLOCKED_ALERT);

  render(<Provider store={store}><ExpansionScreen /></Provider>);
  const button = screen.getByRole('button', { name: /^Expansion/ });
  expect(button).toHaveClass('guide-target');
  fireEvent.click(button);
  expect(store.getState().guide.expansionSeen).toBe(true);
  expect(button).not.toHaveClass('guide-target');
  expect(serialize(store.getState()).guide.expansionSeen).toBe(true);
});
