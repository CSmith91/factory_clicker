// =====================================================================
// ATTACK WAVES: tick step 5b, after pollution (Phase 11 stage 11.4, D40/D44)
//
// A wave sets off when ALL of these hold:
//   - the player has owned a weapon (the first Pistol crafted; user's choice, 2026-12-30,
//     so the first wave never finds them unarmed). Before that it was the Gears research;
//   - at least ATTACK_COOLDOWN_SECONDS of game time since the last wave;
//   - the pollution has reached the nests: the pool is past ATTACK_REACH_POLLUTION (300),
//     and what is above it can buy a FULL wave of waveSize(evolution) small biters at
//     pollutionToJoin (4) each, e.g. evolution 0.01 → 2 biters → a pool of 308
//     (user's design, 2026-12-30; it replaced "sites cleared squared");
//   - something is polluting (a wave needs a target).
// The wave takes 4 pollution per biter from the pool; the rest stays.
// Target: a site or patch that is polluting now, picked at random in proportion to
// its pollution per minute (the biggest polluter is hit most often, not always).
// Since 11.6b the wave stays on as a swarm that attacks (swarms/swarms.js). Since D53 step 4
// it first approaches for APPROACH_SECONDS: the place shows "Swarm approaching", and the
// "Attack!" alert waits until its first damage (user's rule).
// =====================================================================

import { spendPollution, recordAttack, markArmed } from './pollutionSlice';
import { itemCount } from '../../inventory';
import { itemsForSlot } from '../player/playerThunks';
import { pollutionSources } from './pollutionThunks';
import { secondsToTicks } from '../../engine/constants';
import { ENEMY_DEFS, ATTACK_COOLDOWN_SECONDS, ATTACK_REACH_POLLUTION, APPROACH_SECONDS, waveSize } from '../../../data/enemies';
import { addSwarm } from '../swarms/swarmsSlice';

export const WAVE_ENEMY = 'Small Biter';
const COST_PER_BITER = ENEMY_DEFS[WAVE_ENEMY].pollutionToJoin;

export const nextWaveSize = (state) => waveSize(state.pollution.evolution);
export const waveCost = (biters) => biters * COST_PER_BITER;
// The pool a wave of this size needs: the reach to the nests, then 4 per biter
export const poolForWave = (biters) => ATTACK_REACH_POLLUTION + waveCost(biters);
export const attacksStarted = (state) => Boolean(state.pollution.armed);
// Owns a weapon (equipped ones count: `count` is everything owned)
export const ownsWeapon = (state) => itemsForSlot('weapon').some(name => itemCount(state, name) > 0);

// Game ticks until another wave may set off (0 = ready).
export const cooldownTicksLeft = (state) => {
    const last = state.pollution.lastAttack?.tick;
    if (last === undefined || last === null) return 0;
    return Math.max(0, last + secondsToTicks(ATTACK_COOLDOWN_SECONDS) - state.game.tickCount);
};

// Polluting locations, merged per site or patch: [{ loc, where, perMinute }]
export const attackTargets = (state) => {
    const byLoc = new Map();
    for (const s of pollutionSources(state)) {
        const t = byLoc.get(s.loc) || { loc: s.loc, where: s.where, perMinute: 0 };
        t.perMinute += s.perMinute;
        byLoc.set(s.loc, t);
    }
    return [...byLoc.values()];
};

// Weighted pick: roll is in [0, 1). Pure, so tests can choose the roll.
export const pickTarget = (targets, roll) => {
    const total = targets.reduce((sum, t) => sum + t.perMinute, 0);
    let left = roll * total;
    for (const t of targets) {
        if (left < t.perMinute) return t;
        left -= t.perMinute;
    }
    return targets[targets.length - 1];
};

export const checkAttack = () => (dispatch, getState) => {
    const state = getState();
    if (!attacksStarted(state)) {
        if (ownsWeapon(state)) dispatch(markArmed());   // waves can come from the next tick
        return;
    }
    if (cooldownTicksLeft(state) > 0) return;
    const biters = nextWaveSize(state);
    if (state.pollution.pool < poolForWave(biters)) return;
    const targets = attackTargets(state);
    if (targets.length === 0) return;
    const target = pickTarget(targets, Math.random());
    dispatch(spendPollution(waveCost(biters)));
    dispatch(recordAttack({ tick: state.game.tickCount, loc: target.loc, where: target.where, biters }));
    // The wave stays as a swarm (stage 11.6b, D48): tick step 5c brings it in and makes it attack
    dispatch(addSwarm({
        enemy: WAVE_ENEMY, biters: Array(biters).fill(ENEMY_DEFS[WAVE_ENEMY].health),
        loc: target.loc, where: target.where, approachTicks: secondsToTicks(APPROACH_SECONDS),
    }));
};
