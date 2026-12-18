// =====================================================================
// THE LAB RESEARCH ENGINE (Phase 9 stage 9.3, D32/D33)
//
//   - Pack researches have units / unitCost / unitTime (src/data/research.js).
//   - One active research at a time (startResearch). Labs idle without one.
//   - Shared cycle (D33): a Lab site works one unit at a time; each tick adds
//     machines × power satisfaction work, and a unit needs unitTime ÷ researchSpeed s
//     of work at speed 1. So 2 labs finish a 10 s unit in 5 s.
//   - A site takes the unit's packs when it starts it. Removing a Lab mid-unit
//     loses that unit (takeMachine clears the cycle, D18 Q6.3).
//   - A started unit remembers its research, so switching never loses it (D33).
//   - Sites never start more units than the research has left (units in
//     progress elsewhere count), so packs are never spent past the end.
// Runs from machineStep (tick step 5). Must not import sitesThunks (import cycle).
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { unlockItem } from '../research/researchSlice';
import { applyEffect } from '../research/researchThunks';
import { setActiveResearch, addUnit } from './labResearchSlice';
import { changePacks, startLabCycle, advanceLabCycle, endCycle } from '../sites/sitesSlice';
import { electricSpeed } from '../power/consumers';
import { secondsToTicks } from '../../engine/constants';
import { RESEARCH_DEFS } from '../../../data/research';
import { INGREDIENT_DEFS } from '../../../data/items';

const LAB_SPEED = INGREDIENT_DEFS['Lab']?.researchSpeed || 1;

export const isPackResearch = (key) => Boolean(RESEARCH_DEFS[key]?.units);
export const unitsDone = (state, key) => state.labResearch?.unitsDone[key] || 0;
export const activeResearch = (state) => state.labResearch?.active || null;

// Work for one unit: one per Lab per tick at full power.
export const unitWork = (key) => secondsToTicks(RESEARCH_DEFS[key].unitTime / LAB_SPEED);

const siteOf = (state, siteId) => state.sites.list.find(s => s.id === siteId);
const unitsInProgress = (state, key) => state.sites.list.filter(s => s.cycle?.research === key).length;
export const hasPacksFor = (site, key) =>
    Object.entries(RESEARCH_DEFS[key].unitCost).every(([pack, n]) => (site.packs?.[pack] || 0) >= n);

// Can any more units of this research be started (by anyone)?
export const unitsLeftToStart = (state, key) =>
    RESEARCH_DEFS[key].units - unitsDone(state, key) - unitsInProgress(state, key);

// The player picks the active research on the Research screen.
export const startResearch = (key) => (dispatch, getState) => {
    const r = getState().unlockables[key];
    if (!isPackResearch(key) || !r?.isVisible || r.unlocked) return false;
    dispatch(setActiveResearch(key));
    return true;
};

const completeResearch = (key) => (dispatch, getState) => {
    if (getState().unlockables[key]?.unlocked) return;
    dispatch(unlockItem(key));
    for (const effect of RESEARCH_DEFS[key].effects || []) applyEffect(dispatch, effect);
    if (activeResearch(getState()) === key) dispatch(setActiveResearch(null));
    dispatch(addAlert(`Research complete: ${RESEARCH_DEFS[key].title}`, 'unlock'));   // unlock.wav (user's choice)
};

export const labStep = (siteId) => (dispatch, getState) => {
    let site = siteOf(getState(), siteId);
    const loc = `site:${siteId}`;

    if (site.cycle) {
        const speed = electricSpeed(getState(), loc);
        if (speed > 0) dispatch(advanceLabCycle({ siteId, amount: site.machines * speed }));
        site = siteOf(getState(), siteId);
        const key = site.cycle.research;
        if (site.cycle.work < unitWork(key)) return;
        dispatch(addUnit(key));
        dispatch(endCycle(siteId));
        if (unitsDone(getState(), key) >= RESEARCH_DEFS[key].units) dispatch(completeResearch(key));
        site = siteOf(getState(), siteId);
    }

    // Start the next unit of the active research.
    const state = getState();
    const key = activeResearch(state);
    if (!key || state.unlockables[key]?.unlocked || site.machines < 1) return;
    if (electricSpeed(state, loc) <= 0) return;
    if (unitsLeftToStart(state, key) < 1 || !hasPacksFor(site, key)) return;
    for (const [pack, n] of Object.entries(RESEARCH_DEFS[key].unitCost)) {
        dispatch(changePacks({ siteId, itemName: pack, amount: -n }));
    }
    dispatch(startLabCycle({ siteId, research: key }));
};
