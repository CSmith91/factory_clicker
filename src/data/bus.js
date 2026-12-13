// =====================================================================
// BELT BUS LANES (Phase 7c, D19)
// Copied exactly from the old game's `lanes` (pre-redux/OldApp.js lines 74-81):
// clearing cost and gain per lane. In the old game every item had its own 8 lanes;
// now there is ONE bus of 8 lanes, and each lane picks where it takes from.
// startsUnlocked: lanes 1-2 could be used in live play; 3-8 only in testMode, and
// what unlocks them is still open (journal OQ4).
// =====================================================================
export const BUS_LANES = [
    { no: 1, cost: { Stone: 20 }, gain: { Wood: 30 }, startsUnlocked: true },
    { no: 2, cost: { Stone: 25 }, gain: { Wood: 30 }, startsUnlocked: true },
    { no: 3, cost: { Stone: 30 }, gain: { Wood: 30 }, startsUnlocked: false },
    { no: 4, cost: { Stone: 35 }, gain: { Wood: 30 }, startsUnlocked: false },
    { no: 5, cost: { Brick: 20 }, gain: { Wood: 30 }, startsUnlocked: false },
    { no: 6, cost: { Brick: 25 }, gain: { Wood: 30 }, startsUnlocked: false },
    { no: 7, cost: { Brick: 30 }, gain: { Wood: 30 }, startsUnlocked: false },
    { no: 8, cost: { Brick: 35 }, gain: { Wood: 30 }, startsUnlocked: false },
];
