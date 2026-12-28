import { createSlice } from "@reduxjs/toolkit";

// =====================================================================
// HAND-CRAFT QUEUE (Phase 4)
//
// The queue is a list of JOBS. A left-click queues a job of 1 unit; a
// right-click queues a batch of up to 5 units, planned together (decision D15).
// Only the first job advances; the tick (simulateTick step 2) moves it on.
//
// A job:
//   id, product, units, bulk
//   steps:      [{ item, crafts }] grouped: intermediates first, the product last
//   stepIndex:  which group is being crafted
//   craftsDone: crafts finished in that group
//   ticksDone:  progress of the current craft, in ticks
//   delivered:  units of the product already handed to the player
//   consumed:   everything taken from the inventory when the job was queued
//   surplus:    extra intermediates, handed over when the job finishes
//   hammerCost: hammer wear already paid when the job was queued
//   prefix:     cumulative { consumed, surplus, hammerCost } after each unit (for refunds)
//
// Only facts live here. How long a craft takes is read from src/data when
// needed, so a balance change applies to crafts already in the queue.
// =====================================================================

const initialState = {
  jobs: [],
  nextId: 1,
};

const craftQueueSlice = createSlice({
  name: "craftQueue",
  initialState,
  reducers: {
    // payload: a plan from planCraft, plus { product, bulk }
    enqueueJob: (state, action) => {
      const { product, bulk, units, steps, consumed, surplus, hammerCost, prefix } = action.payload;
      state.jobs.push({
        id: state.nextId,
        product, units, bulk: Boolean(bulk),
        steps, stepIndex: 0, craftsDone: 0, ticksDone: 0, delivered: 0,
        consumed, surplus, hammerCost, prefix,
      });
      state.nextId += 1;
    },
    // One tick of work on the first job's current craft.
    tickCraft: (state, action) => {
      if (state.jobs.length > 0) state.jobs[0].ticksDone += action.payload ?? 1;   // hand speed (11.9c)
    },
    // The first job's current craft is complete: move to the next craft or group.
    finishCraft: (state) => {
      const job = state.jobs[0];
      if (!job) return;
      const step = job.steps[job.stepIndex];
      if (step.item === job.product && job.stepIndex === job.steps.length - 1) {
        job.delivered += 1;
      }
      job.ticksDone = 0;
      job.craftsDone += 1;
      if (job.craftsDone >= step.crafts) {
        job.stepIndex += 1;
        job.craftsDone = 0;
      }
    },
    removeJob: (state, action) => {
      state.jobs = state.jobs.filter(job => job.id !== action.payload);
    },
    resetQueue: () => initialState,
  }
});

export const {
  enqueueJob,
  tickCraft,
  finishCraft,
  removeJob,
  resetQueue,
} = craftQueueSlice.actions;

export default craftQueueSlice.reducer;
