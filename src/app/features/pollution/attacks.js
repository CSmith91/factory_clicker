// =====================================================================
// ATTACK WAVES: tick step 5b, after pollution (Phase 11 stage 11.4, D40/D44)
//
// A wave sets off when ALL of these hold:
//   - the tutorial is over (the Gears research, craft1);
//   - at least ATTACK_COOLDOWN_SECONDS of game time since the last wave;
//   - the pool can buy a FULL wave: maxWaveSize(sites cleared) small biters at
//     pollutionToJoin (4) each, e.g. 3 sites cleared → 9 biters → 36 pollution;
//   - something is polluting (a wave needs a target).
// The wave takes 4 pollution per biter; the rest of the pool stays.
// Target: a site or patch that is polluting now, picked at random in proportion to
// its pollution per minute (the biggest polluter is hit most often, not always).
// No warning. Since 11.6b the wave stays on as a swarm that attacks (swarms/swarms.js).
// =====================================================================

import { spendPollution, recordAttack } from './pollutionSlice';
import { pollutionSources } from './pollutionThunks';
import { addAlert } from '../notifications/notificationsSlice';
import { secondsToTicks } from '../../engine/constants';
import { ENEMY_DEFS, ATTACK_COOLDOWN_SECONDS, maxWaveSize } from '../../../data/enemies';
import { addSwarm } from '../swarms/swarmsSlice';

export const WAVE_ENEMY = 'Small Biter';
const COST_PER_BITER = ENEMY_DEFS[WAVE_ENEMY].pollutionToJoin;

export const sitesCleared = (state) => state.sites.list.filter(site => site.status !== 'blocked').length;
export const nextWaveSize = (state) => maxWaveSize(sitesCleared(state));
export const waveCost = (biters) => biters * COST_PER_BITER;
export const attacksStarted = (state) => Boolean(state.unlockables.craft1?.unlocked);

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
    if (!attacksStarted(state) || cooldownTicksLeft(state) > 0) return;
    const biters = nextWaveSize(state);
    if (biters < 1 || state.pollution.pool < waveCost(biters)) return;
    const targets = attackTargets(state);
    if (targets.length === 0) return;
    const target = pickTarget(targets, Math.random());
    dispatch(spendPollution(waveCost(biters)));
    dispatch(recordAttack({ tick: state.game.tickCount, loc: target.loc, where: target.where, biters }));
    // The wave stays as a swarm (stage 11.6b, D48): tick step 5c makes it attack
    dispatch(addSwarm({ enemy: WAVE_ENEMY, biters: Array(biters).fill(ENEMY_DEFS[WAVE_ENEMY].health), loc: target.loc, where: target.where }));
    dispatch(addAlert(`Attack! ${biters} small ${biters === 1 ? 'biter' : 'biters'} attacked ${target.where}.`));
};
