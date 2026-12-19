// =====================================================================
// TIME OF DAY (Phase 8 stage 8.10, D26, Q8.17)
//
// The clock is the saved tick count: one day = DAY_LENGTH_SECONDS × 20 ticks.
// So it is already saved, follows debug speed, and pauses with the game (no catch-up, D34)
// moves it on for free. Nothing here changes state: darkness is display only,
// and solar power (later) can read the same timeOfDay.
// =====================================================================

import { TICKS_PER_SECOND } from '../../engine/constants';
import {
    DAY_LENGTH_SECONDS, DUSK_START, NIGHT_START, DAWN_START, DARKEST, SOFT_NIGHT_MAX,
} from '../../../data/daylight';

export const TICKS_PER_DAY = DAY_LENGTH_SECONDS * TICKS_PER_SECOND;   // 12,000

// 0 → 1 through the day; 0 = start of full daylight.
export const timeOfDay = (tickCount) => (tickCount % TICKS_PER_DAY) / TICKS_PER_DAY;
export const selectTimeOfDay = (state) => timeOfDay(state.game.tickCount);

// Q8.17b: dusk and dawn ease in and out (smoothstep), rather than a straight line.
const smooth = (k) => k * k * (3 - 2 * k);

// How dark the page is at time t: 0 (day) up to DARKEST (night).
export const darknessAt = (t) => {
    if (t < DUSK_START) return 0;
    if (t < NIGHT_START) return DARKEST * smooth((t - DUSK_START) / (NIGHT_START - DUSK_START));
    if (t < DAWN_START) return DARKEST;
    return DARKEST * (1 - smooth((t - DAWN_START) / (1 - DAWN_START)));
};

// What the overlay shows: capped by "Softer nights" (Q8.17d).
export const shownDarkness = (t, softer) => Math.min(darknessAt(t), softer ? SOFT_NIGHT_MAX : 1);

// A word for the time, for the overlay's label and tests.
export const phaseOf = (t) =>
    t < DUSK_START ? 'day' : t < NIGHT_START ? 'dusk' : t < DAWN_START ? 'night' : 'dawn';
