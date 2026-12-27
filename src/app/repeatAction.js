// =====================================================================
// BULK ADD / REMOVE (stage 11.5+, D47)
//
// repeatAction(makeAction, n) runs a player action (a thunk such as addMachineToSite) up to
// n times, and stops at the first try that does nothing. So a "+5" does what it can, from 1
// to 5, and it can never do something the single "+" would refuse: it *is* the single "+".
//
// How it knows a try worked: it watches what the action dispatches. Every add/remove action
// checks first and then acts, and a refused one dispatches nothing but its alert. So any other
// action means "it worked".
//   - The first try is exactly the single button, alert and all. If it can do none, the
//     player sees the same message as a plain "+".
//   - Later tries are quiet: once something has been added, "only 3 of 5 fitted" is no error.
// Returns how many times it worked.
// =====================================================================

import { addAlert } from './features/notifications/notificationsSlice';
import { RESEARCH_DEFS } from '../data/research';

export const repeatAction = (makeAction, n) => (dispatch, getState) => {
    let done = 0;
    for (let i = 0; i < n; i += 1) {
        const quiet = i > 0;
        let worked = false;
        const watch = (action) => {
            if (typeof action === 'function') return action(watch, getState);   // nested thunks
            if (action.type === addAlert.type) return quiet ? undefined : dispatch(action);
            worked = true;
            return dispatch(action);
        };
        makeAction()(watch, getState);
        if (!worked) break;
        done += 1;
    }
    return done;
};

// The bulk amounts the player has researched, smallest first: [] before Bulk Handling, then [5].
// Later researches with { bulkAdd: 10 } and so on add options to the Settings dropdown.
export const selectBulkAmounts = (state) =>
    Object.entries(RESEARCH_DEFS)
        .filter(([key]) => state.unlockables[key]?.unlocked)
        .flatMap(([, def]) => (def.effects || []).filter(e => e.bulkAdd).map(e => e.bulkAdd))
        .sort((a, b) => a - b);
