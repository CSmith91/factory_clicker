// =====================================================================
// PIPE LANES: a Power site's water connection (Phase 8 stage 8.5)
//   - attached from the idle pool, like machines (user's choice, 2026-12-16);
//   - a site needs selectPipeLanesNeeded lanes (Q8.12: 1 lane = 100 Pipes),
//     and more than that does nothing, so no more can be attached;
//   - every connected site shares the Water patch's pumps; no per-lane cap (user's choice).
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { decrementIngredientIdleCount, incrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import { attach, detach } from './attachmentsSlice';
import { selectPipeLanesNeeded } from '../../selectors';
import { fluidSupply } from '../pumps/pumpsThunks';

export const PIPE_LANE = 'Pipe Lane';

// Same key as inserters' siteKey (locations.js), written out here: sitesThunks imports this
// file, and locations.js imports sitesThunks, so importing it would make a cycle.
const siteKey = (id) => `site:${id}`;

export const attachedCount = (state, loc, type) => state.attachments[loc]?.[type] || 0;

const powerSite = (state, siteId) => {
    const site = state.sites.list.find(s => s.id === siteId);
    return site?.status === 'active' && site.purpose === 'power' ? site : null;
};

// Is the site piped to the Water patch (enough Pipe Lanes attached)?
export const isPiped = (state, siteId) =>
    attachedCount(state, siteKey(siteId), PIPE_LANE) >= selectPipeLanesNeeded(state);

// Does water reach the site: piped, and at least one pump on the Water patch?
export const hasWater = (state, siteId) => isPiped(state, siteId) && fluidSupply(state, 'Water') > 0;

export const attachPipeLane = (siteId) => (dispatch, getState) => {
    const state = getState();
    if (!powerSite(state, siteId)) return;
    const needed = selectPipeLanesNeeded(state);
    if (attachedCount(state, siteKey(siteId), PIPE_LANE) >= needed) {
        dispatch(addAlert(`This site already has the ${needed} ${PIPE_LANE}${needed === 1 ? '' : 's'} it needs.`));
        return;
    }
    if ((state.ingredients[PIPE_LANE]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${PIPE_LANE}s`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: PIPE_LANE, amount: 1 }));
    dispatch(attach({ loc: siteKey(siteId), type: PIPE_LANE }));
};

export const detachPipeLane = (siteId) => (dispatch, getState) => {
    if (attachedCount(getState(), siteKey(siteId), PIPE_LANE) < 1) return;
    dispatch(detach({ loc: siteKey(siteId), type: PIPE_LANE }));
    dispatch(incrementIngredientIdleCount({ itemName: PIPE_LANE, amount: 1 }));
};
