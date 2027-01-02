// =====================================================================
// BASE EXPANSION (stage 8.9, Q8.16, D30)
//   - the Expansion screen appears with the 'radar' research;
//   - the player spends Radars to find the next row of SITES_PER_ROW sites:
//     radarsToFindRow(rows found so far) = 5, 10, 20, 40... (src/data/sites.js);
//   - a found row arrives blocked by trees (treesForSite), cleared as before.
//     From row 3, its sites are guarded by nests and worms, rolled as the row is found (D57).
//   - sites further out need more lanes (selectors: siteRow, select*LanesNeeded).
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { addSiteRow } from '../sites/sitesSlice';
import { rollGuards } from '../nests/nests';
import { itemCount, changeInventory } from '../../inventory';
import { selectRowsFound } from '../../selectors';
import { SITES_PER_ROW, radarsToFindRow } from '../../../data/sites';

export const RADAR = 'Radar';

export const EXPANSION_RESEARCH = 'radar';
export const expansionUnlocked = (state) => Boolean(state.unlockables[EXPANSION_RESEARCH]?.unlocked);
// Said when Radar is researched (2026-12-30): the Expansion button used to appear unexplained
export const EXPANSION_UNLOCKED_ALERT = 'Expansion unlocked: craft Radars and spend them on the Expansion screen (E) to find a new row of sites.';

// Radars the next row costs.
export const nextRowCost = (state) => radarsToFindRow(selectRowsFound(state));

export const findRow = () => (dispatch, getState) => {
    const state = getState();
    if (!expansionUnlocked(state)) return false;
    const cost = nextRowCost(state);
    if (itemCount(state, RADAR) < cost) {
        dispatch(addAlert(`Finding a new row needs ${cost} Radars.`));
        return false;
    }
    changeInventory(dispatch, RADAR, -cost);
    dispatch(addSiteRow(SITES_PER_ROW));
    dispatch(rollGuards());   // D57: each guarded site is rolled once, now
    return true;
};
