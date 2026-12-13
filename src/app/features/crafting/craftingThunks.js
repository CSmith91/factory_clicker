// =====================================================================
// CRAFTING THUNKS (Phase 4)
//
//   queueCraft(product, maxUnits)  the player clicks an inventory item (1) or right-clicks it (5)
//   cancelCraft(jobId)             the player clicks a job in the queue
//   advanceCrafting()              one tick of work; called by simulateTick (step 2)
//
// Resources and hammer wear are taken UP FRONT, when the craft is queued
// (as in the old game and in Factorio). They are held by the job until it
// finishes or is cancelled. Because of that, nothing can be spent twice.
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { incrementOreCount, decrementOreCount } from '../ores/oresSlice';
import {
    incrementIngredientCount, decrementIngredientCount,
    incrementIngredientIdleCount, decrementIngredientIdleCount,
} from '../ingredients/ingredientsSlice';
import { adjustDurability } from '../tools/toolsSlice';
import { enqueueJob, tickCraft, finishCraft, removeJob } from '../queue/craftQueueSlice';
import { planCraft, multiplierOf } from './planner';
import { selectIncoming } from '../../selectors';
import { secondsToTicks } from '../../engine/constants';
import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';

const FAIL_MESSAGES = {
    storage:   (p) => `Storage is full. You cannot craft ${p}.`,
    broken:    (p) => `Your Hammer is broken. You cannot craft ${p}.`,
    resources: (p) => `Not enough resources to craft ${p}.`,
    hammer:    (p) => `Your hammer will break before crafting ${p}. Either repair it or craft more intermediary ingredients.`,
};

// Add or remove items from the inventory. Machines also move in and out of the idle pool.
// Adding is never capped: refunds may go over the storage cap (decision D15).
const changeInventory = (dispatch, name, amount) => {
    if (amount === 0) return;
    if (ORE_DEFS[name]) {
        dispatch(amount > 0
            ? incrementOreCount({ itemName: name, amount })
            : decrementOreCount({ itemName: name, amount: -amount }));
        return;
    }
    dispatch(amount > 0
        ? incrementIngredientCount({ itemName: name, amount })
        : decrementIngredientCount({ itemName: name, amount: -amount }));
    if (INGREDIENT_DEFS[name]?.isMachine) {
        dispatch(amount > 0
            ? incrementIngredientIdleCount({ itemName: name, amount })
            : decrementIngredientIdleCount({ itemName: name, amount: -amount }));
    }
};

const changeAll = (dispatch, map, sign) => {
    for (const [name, amount] of Object.entries(map)) changeInventory(dispatch, name, sign * amount);
};

export const queueCraft = (product, maxUnits = 1) => (dispatch, getState) => {
    const state = getState();
    const incoming = selectIncoming(state)[product] || 0;
    const plan = planCraft(state, product, maxUnits, incoming);

    if (plan.units === 0) {
        dispatch(addAlert(FAIL_MESSAGES[plan.reason](product)));
        return false;
    }

    changeAll(dispatch, plan.consumed, -1);
    dispatch(adjustDurability({ toolName: 'Hammer', delta: -plan.hammerCost }));
    dispatch(enqueueJob({ ...plan, product, bulk: maxUnits > 1 }));
    return true;
};

// Cancel a job (a batch is always cancelled whole, D15).
// Refund: everything the job took, plus its hammer wear (unlike Factorio, the hammer is refunded too).
// If a batch has already handed over some units, those units keep their share:
// the refund is the job's total minus the cost of the units delivered, and the
// surplus those units made is handed over. It's as if only those units had been queued.
export const cancelCraft = (jobId) => (dispatch, getState) => {
    const job = getState().craftQueue.jobs.find(j => j.id === jobId);
    if (!job) return;

    const done = job.delivered > 0
        ? job.prefix[job.delivered - 1]
        : { consumed: {}, surplus: {}, hammerCost: 0 };

    for (const [name, amount] of Object.entries(job.consumed)) {
        changeInventory(dispatch, name, amount - (done.consumed[name] || 0));
    }
    changeAll(dispatch, done.surplus, +1);
    dispatch(adjustDurability({ toolName: 'Hammer', delta: job.hammerCost - done.hammerCost }));
    dispatch(removeJob(jobId));
};

// How many ticks one craft of an item takes.
export const craftTicks = (item) => secondsToTicks(INGREDIENT_DEFS[item].craftTime);

// One tick of hand crafting. Only the first job in the queue moves.
export const advanceCrafting = () => (dispatch, getState) => {
    const job = getState().craftQueue.jobs[0];
    if (!job) return;

    const step = job.steps[job.stepIndex];
    if (!step) {                                   // nothing left to do (shouldn't happen); tidy up
        dispatch(removeJob(job.id));
        return;
    }

    dispatch(tickCraft());
    if (job.ticksDone + 1 < craftTicks(step.item)) return;

    const isFinal = job.stepIndex === job.steps.length - 1;
    dispatch(finishCraft());
    if (isFinal) {
        changeInventory(dispatch, job.product, multiplierOf(job.product));   // e.g. 1 Wire craft gives 2 Wire
    }

    const after = getState().craftQueue.jobs[0];
    if (after.stepIndex >= after.steps.length) {
        changeAll(dispatch, after.surplus, +1);    // leftover intermediates go to the player
        dispatch(removeJob(after.id));
    }
};
