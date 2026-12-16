// Shared test helpers (imported only by *.test.js files, so they never reach the game build).
import { makeStore, rootReducer } from './app/store';
import { changeInventory } from './app/inventory';
import { setPurpose } from './app/features/sites/sitesSlice';
import { addMachineToSite, addEngineToSite, loadSite } from './app/features/sites/sitesThunks';
import { attachPipeLane, attachPoleLane } from './app/features/attachments/attachmentsThunks';
import { addPump } from './app/features/pumps/pumpsThunks';

// The starting state with site 1's trees already cleared (site 1 starts with
// FIRST_SITE_TREES trees). Tests about furnace sites start here instead of clicking.
export const site1ClearedState = () => {
  const initial = rootReducer(undefined, { type: '@@test/init' });   // frozen by Immer, so copy it
  const list = initial.sites.list.map(s => (s.id === 1 ? { ...s, status: 'empty' } : s));
  return { ...initial, sites: { ...initial.sites, list } };
};

export const makeSite1Store = () => makeStore(site1ClearedState());

// Give a location real power (stage 8.7): site 2 becomes a small Power site (1 Boiler with
// 10 Wood, 1 Steam Engine = 900 kW, a Pipe Lane and 1 Offshore Pump), and `loc` gets a Pole Lane.
// Everything used is given first, so the inventory ends as it started.
export const electrify = (store, loc) => {
  const d = store.dispatch;
  d(setPurpose({ siteId: 2, purpose: 'power', machineType: 'Boiler' }));   // skips clearing site 2's trees
  for (const [name, n] of Object.entries({ Boiler: 1, 'Steam Engine': 1, 'Pipe Lane': 1, 'Offshore Pump': 1, 'Pole Lane': 1, Wood: 10 })) {
    changeInventory(d, name, n);
  }
  d(addMachineToSite(2));
  d(addEngineToSite(2));
  for (let i = 0; i < 10; i++) d(loadSite(2, 'Wood'));
  d(attachPipeLane(2));
  d(addPump('Water', 'Offshore Pump'));
  d(attachPoleLane(loc));
};
