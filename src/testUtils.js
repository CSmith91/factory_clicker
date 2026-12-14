// Shared test helpers (imported only by *.test.js files, so they never reach the game build).
import { makeStore, rootReducer } from './app/store';

// The starting state with site 1's trees already cleared (site 1 starts with
// FIRST_SITE_TREES trees). Tests about furnace sites start here instead of clicking.
export const site1ClearedState = () => {
  const initial = rootReducer(undefined, { type: '@@test/init' });   // frozen by Immer, so copy it
  const list = initial.sites.list.map(s => (s.id === 1 ? { ...s, status: 'empty' } : s));
  return { ...initial, sites: { ...initial.sites, list } };
};

export const makeSite1Store = () => makeStore(site1ClearedState());
